import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  RoomBusyStatus,
  AvailabilityConflicts,
  AvailableTeacher,
  CheckAvailability,
  CreateSlot,
  PlanningAudience,
  PlanningContent,
  Slot,
  TeachingPlanning,
  UpdateSlot,
} from '@unilim-edt/shared';
import { toUnavailableRanges } from '../../common/availability';
import { fromTimeOfDay } from '../../common/mappers';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { applyRecurringRulesToWeek } from '../years/years.service';

/** Heure stockée en `time` : Prisma la rend au 1er janvier 1970 en UTC, d'où les `getUTC…`. */
const toMinutes = (value: Date): number => value.getUTCHours() * 60 + value.getUTCMinutes();

const SLOT_INCLUDE = {
  teaching: { select: { id: true, title: true, apogeeCode: true } },
  promotion: { select: { id: true, name: true } },
  group: { select: { id: true, name: true } },
  subgroup: { select: { id: true, name: true } },
  timetableEntry: { select: { id: true } },
  teachers: {
    select: {
      teacher: {
        select: {
          id: true,
          user: { select: { acronym: true, firstName: true, lastName: true } },
        },
      },
    },
  },
} satisfies Prisma.SlotInclude;

type SlotRow = Prisma.SlotGetPayload<{ include: typeof SLOT_INCLUDE }>;

function toSlot(row: SlotRow, possibleRoomIds: number[]): Slot {
  return {
    id: row.id,
    weekId: row.weekId,
    teachingId: row.teachingId,
    teaching: row.teaching,
    courseType: row.courseType,
    durationMinutes: row.durationMinutes,
    promotionId: row.promotionId,
    groupId: row.groupId,
    subgroupId: row.subgroupId,
    promotion: row.promotion,
    group: row.group,
    subgroup: row.subgroup,
    teachers: row.teachers.map((link) => ({
      id: link.teacher.id,
      acronym: link.teacher.user.acronym,
      firstName: link.teacher.user.firstName,
      lastName: link.teacher.user.lastName,
    })),
    substituteTeacherId: row.substituteTeacherId,
    isNeutralized: row.isNeutralized,
    isEvaluation: row.isEvaluation,
    isAutonomous: row.isAutonomous,
    isReplaced: row.isReplaced,
    possibleRoomIds,
    timetableEntryId: row.timetableEntry?.id ?? null,
  };
}

/** Un créneau, tel que le calendrier prévisionnel l'affiche (durées en heures). */
function toContent(slot: Slot): PlanningContent {
  const teachers = slot.teachers.map((teacher) => ({ id: teacher.id, code: teacher.acronym }));
  return {
    id: slot.id,
    hours: slot.durationMinutes / 60,
    type: slot.courseType,
    teachers,
    teacherIds: teachers.map((teacher) => teacher.id),
    teacherCodes: teachers.map((teacher) => teacher.code),
    substituteId: slot.substituteTeacherId,
    isNeutralized: slot.isNeutralized,
    isEvaluation: slot.isEvaluation,
    isAutonomous: slot.isAutonomous,
    isReplaced: slot.isReplaced,
    weekId: slot.weekId,
    teachingId: slot.teachingId,
    possibleRoomIds: slot.possibleRoomIds,
    ...(slot.promotionId === null ? {} : { promotionId: slot.promotionId }),
    ...(slot.groupId === null ? {} : { groupId: slot.groupId }),
    ...(slot.subgroupId === null ? {} : { subgroupId: slot.subgroupId }),
  };
}

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Salles déclarées possibles, par enseignement et type de cours. Une seule requête pour tous
   * les créneaux affichés, plutôt qu'une par créneau.
   */
  private async possibleRooms(rows: SlotRow[]): Promise<Map<string, number[]>> {
    const teachingIds = [...new Set(rows.map((row) => row.teachingId))];
    if (teachingIds.length === 0) {
      return new Map();
    }
    const links = await this.prisma.teachingRoom.findMany({
      where: { teachingId: { in: teachingIds } },
      select: { teachingId: true, courseType: true, roomId: true },
    });
    const byKey = new Map<string, number[]>();
    for (const link of links) {
      const key = `${link.teachingId}:${link.courseType}`;
      byKey.set(key, [...(byKey.get(key) ?? []), link.roomId]);
    }
    return byKey;
  }

  private async decorate(rows: SlotRow[]): Promise<Slot[]> {
    const rooms = await this.possibleRooms(rows);
    return rows.map((row) => toSlot(row, rooms.get(`${row.teachingId}:${row.courseType}`) ?? []));
  }

  /** Créneaux prévisionnels d'une semaine. */
  async list(weekId: number): Promise<Slot[]> {
    await this.prisma.week.findUniqueOrThrow({ where: { id: weekId }, select: { id: true } });
    const rows = await this.prisma.slot.findMany({
      where: { weekId },
      include: SLOT_INCLUDE,
      orderBy: { id: 'asc' },
    });
    return this.decorate(rows);
  }

  async get(id: number): Promise<Slot> {
    const row = await this.prisma.slot.findUniqueOrThrow({ where: { id }, include: SLOT_INCLUDE });
    return (await this.decorate([row]))[0]!;
  }

  /**
   * Prévisionnel d'un enseignement : ses créneaux semaine par semaine, et ce qu'il reste à
   * placer par rapport au volume horaire annoncé.
   *
   * Chaque semaine est rendue sous la forme qu'attend le calendrier : la promotion porte ses
   * CM, ses groupes portent leurs TD, leurs sous-groupes portent leurs TP. Les publics sans
   * créneau apparaissent quand même, pour que toutes les lignes restent affichées.
   */
  async planning(teachingId: number): Promise<TeachingPlanning> {
    const teaching = await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: {
        id: true,
        yearId: true,
        periodId: true,
      },
    });

    const [weeks, rows, promotions] = await Promise.all([
      this.prisma.week.findMany({
        where: { yearId: teaching.yearId },
        select: { id: true, name: true, number: true },
        orderBy: { number: 'asc' },
      }),
      this.prisma.slot.findMany({
        where: { teachingId },
        include: SLOT_INCLUDE,
        orderBy: { id: 'asc' },
      }),
      this.prisma.promotion.findMany({
        where: {
          yearId: teaching.yearId,
          // Un enseignement rattaché à une période ne concerne que les promotions qui la suivent.
          ...(teaching.periodId === null
            ? {}
            : { periods: { some: { periodId: teaching.periodId } } }),
        },
        select: {
          id: true,
          name: true,
          // Les groupes et sous-groupes archivés n'ont plus de ligne dans le calendrier
          groups: {
            where: { archived: false },
            select: {
              id: true,
              name: true,
              subgroups: { where: { archived: false }, select: { id: true, name: true } },
            },
            orderBy: { name: 'asc' },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const slots = await this.decorate(rows);

    return {
      teachingId,
      year: { id: teaching.yearId },
      weeks: weeks.map((week) => ({
        id: week.id,
        week: week.number,
        name: week.name,
        groups: promotions.map((promotion) =>
          this.audienceTree(
            promotion,
            slots.filter((slot) => slot.weekId === week.id),
          ),
        ),
      })),
    };
  }

  /** Une promotion, ses groupes et ses sous-groupes, garnis des créneaux qui les concernent. */
  private audienceTree(
    promotion: {
      id: number;
      name: string;
      groups: { id: number; name: string; subgroups: { id: number; name: string }[] }[];
    },
    slots: Slot[],
  ): PlanningAudience {
    return {
      id: promotion.id,
      promotionId: promotion.id,
      name: promotion.name,
      type: 'CM',
      contents: slots
        .filter((slot) => slot.promotionId === promotion.id)
        .map((slot) => toContent(slot)),
      groups: promotion.groups.map((group) => ({
        id: group.id,
        promotionId: promotion.id,
        name: group.name,
        type: 'TD' as const,
        contents: slots.filter((slot) => slot.groupId === group.id).map((slot) => toContent(slot)),
        groups: group.subgroups.map((subgroup) => ({
          id: subgroup.id,
          promotionId: promotion.id,
          name: subgroup.name,
          type: 'TP' as const,
          contents: slots
            .filter((slot) => slot.subgroupId === subgroup.id)
            .map((slot) => toContent(slot)),
        })),
      })),
    };
  }

  async create(input: CreateSlot): Promise<Slot> {
    if (input.durationMinutes % 30) {
      throw new BadRequestException("La durée du cours n'est pas un multiple de 30.");
    }

    const row = await this.prisma.slot.create({
      data: {
        weekId: input.weekId,
        teachingId: input.teachingId,
        courseType: input.courseType,
        durationMinutes: input.durationMinutes,
        promotionId: input.promotionId ?? null,
        groupId: input.groupId ?? null,
        subgroupId: input.subgroupId ?? null,
        substituteTeacherId: input.substituteTeacherId ?? null,
        isNeutralized: input.isNeutralized,
        isEvaluation: input.isEvaluation,
        isAutonomous: input.isAutonomous,
        isReplaced: input.isReplaced,
        teachers: { create: input.teacherIds.map((teacherId) => ({ teacherId })) },
      },
      include: SLOT_INCLUDE,
    });
    return (await this.decorate([row]))[0]!;
  }

  async update(id: number, input: UpdateSlot): Promise<Slot> {
    const data: Prisma.SlotUpdateInput = {};
    if (input.durationMinutes !== undefined) {
      if (input.durationMinutes % 30) {
        throw new BadRequestException("La durée du cours n'est pas un multiple de 30.");
      }
      data.durationMinutes = input.durationMinutes;
    }
    if ('substituteTeacherId' in input) {
      data.substituteTeacher =
        input.substituteTeacherId == null
          ? { disconnect: true }
          : { connect: { id: input.substituteTeacherId } };
    }
    if (input.isNeutralized !== undefined) {
      data.isNeutralized = input.isNeutralized;
    }
    if (input.isEvaluation !== undefined) {
      data.isEvaluation = input.isEvaluation;
    }
    if (input.isAutonomous !== undefined) {
      data.isAutonomous = input.isAutonomous;
    }
    if (input.isReplaced !== undefined) {
      data.isReplaced = input.isReplaced;
    }
    if (input.teacherIds !== undefined) {
      data.teachers = {
        deleteMany: {},
        create: input.teacherIds.map((teacherId) => ({ teacherId })),
      };
    }

    const row = await this.prisma.slot.update({ where: { id }, data, include: SLOT_INCLUDE });
    return (await this.decorate([row]))[0]!;
  }

  /** Supprime un créneau. Le cours placé qui en découle suit (#2). */
  async remove(id: number): Promise<void> {
    await this.prisma.slot.delete({ where: { id } });
  }

  /**
   * Enseignants d'une année, avec ce qu'ils ont déjà cette semaine et leur disponibilité
   * déclarée. Sert à choisir qui mettre sur un créneau.
   */
  async availableTeachers(weekId: number, teachingId?: number): Promise<AvailableTeacher[]> {
    const week = await this.prisma.week.findUniqueOrThrow({
      where: { id: weekId },
      select: { id: true, yearId: true },
    });

    const teachers = await this.prisma.teacher.findMany({
      where: {
        yearId: week.yearId,
        ...(teachingId === undefined ? {} : { teachings: { some: { teachingId } } }),
      },
      select: {
        id: true,
        user: { select: { acronym: true, firstName: true, lastName: true } },
        slots: {
          where: { slot: { weekId } },
          select: { slot: { select: { durationMinutes: true } } },
        },
        availabilities: {
          where: { OR: [{ weekId: null }, { weekId }] },
          select: { kind: true },
        },
      },
      orderBy: { user: { lastName: 'asc' } },
    });

    return teachers.map((teacher) => ({
      id: teacher.id,
      acronym: teacher.user.acronym,
      firstName: teacher.user.firstName,
      lastName: teacher.user.lastName,
      plannedHours:
        teacher.slots.reduce((total, link) => total + link.slot.durationMinutes, 0) / 60,
      // Indisponible seulement si toutes ses règles de la semaine sont des indisponibilités.
      available:
        teacher.availabilities.length === 0 ||
        teacher.availabilities.some((rule) => rule.kind === 'AVAILABLE'),
    }));
  }

  /**
   * Importe les créneaux prévisionnels depuis un fichier CSV pour une année universitaire donnée.
   * Remplace intégralement les créneaux existants sur les semaines concernées du fichier.
   */
  async importProvisionalFromCsv(yearId: number, csvContent: string) {
    const lines = csvContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length <= 1) {
      throw new BadRequestException('Le fichier est vide ou ne contient que l’en-tête.');
    }
    const header = lines[0];
    //sélectionne automatiquement le point-virgule comme délimiteur s'il est présent dans l'en-tête,
    //et se rabat sur la tabulation dans le cas contraire.
    const delimiter = header?.includes(';') ? ';' : '\t';
    const rawRows = lines.slice(1);

    const parseHours = (val: string | undefined) => parseFloat((val ?? '0').replace(',', '.')) || 0;

    // 1. Préchargement en mémoire des entités de l'année pour éviter les requêtes N+1
    const [weeks, teachings, promotions, teachers, users] = await Promise.all([
      this.prisma.week.findMany({
        where: { yearId },
        select: { id: true, number: true, name: true },
      }),
      this.prisma.teaching.findMany({
        where: { yearId },
        select: { id: true, title: true, apogeeCode: true },
      }),
      this.prisma.promotion.findMany({
        where: { yearId },
        include: {
          groups: {
            include: {
              subgroups: true,
            },
          },
        },
      }),
      this.prisma.teacher.findMany({
        where: { yearId: yearId },
        select: {
          id: true,
          userId: true,
        },
      }),
      this.prisma.user.findMany({
        select: { id: true, firstName: true, lastName: true },
      }),
    ]);

    // Dictionnaires de lookup rapide
    const promoMap = new Map<number, number>();
    const groupMap = new Map<string, number>();
    const subgroupMap = new Map<string, number>();

    promotions.forEach((p, idx) => {
      promoMap.set(idx + 1, p.id);
      promoMap.set(p.id, p.id);

      if (Array.isArray(p.groups)) {
        p.groups.forEach((g) => {
          const gName = String(g.name ?? '')
            .trim()
            .toUpperCase();
          if (!gName) return;

          // Clés complètes (ex: "G1")
          groupMap.set(gName, g.id);
          groupMap.set(`${idx + 1}_${gName}`, g.id);

          // Extraction du numéro seul si le nom est "G1", "GROUPE 1", etc. -> Clé: "1"
          const groupDigits = gName.replace(/\D/g, '');
          if (groupDigits) {
            groupMap.set(groupDigits, g.id);
            groupMap.set(`${idx + 1}_${groupDigits}`, g.id);
          }

          // Traitement des sous-groupes rattachés
          if (Array.isArray(g.subgroups)) {
            g.subgroups.forEach((sg) => {
              const rawSgName = String(sg.name ?? '')
                .trim()
                .toUpperCase();
              if (!rawSgName) return;

              // Clés complètes (ex: "G1A", "1A")
              subgroupMap.set(rawSgName, sg.id);

              // Clé sans le préfixe 'G' (ex: si rawSgName = "G1A", indexer aussi "1A")
              const withoutPrefix = rawSgName.replace(/^G/, '');
              subgroupMap.set(withoutPrefix, sg.id);

              // Si le sous-groupe est juste "A" ou "B", créer la combinaison avec le parent
              const combined = rawSgName.startsWith(gName) ? rawSgName : `${gName}${rawSgName}`;
              subgroupMap.set(combined, sg.id);
              subgroupMap.set(combined.replace(/^G/, ''), sg.id);
            });
          }
        });
      }
    });

    // Dictionnaire : numéro de semaine -> weekId
    const weekMap = new Map<number | string, number>();

    weeks.forEach((w) => {
      // 1. Clé par numéro entier (ex: 12)
      if (w.number != null) {
        weekMap.set(Number(w.number), w.id);
      }
      // 2. Clé par nom textuel (ex: "S12" ou "12")
      if (w.name) {
        const cleanName = String(w.name).trim().toUpperCase();
        weekMap.set(cleanName, w.id);
      }
    });

    const teachingMap = new Map<string, number>();

    teachings.forEach((t) => {
      if (t.title) {
        const rawTitle = t.title.trim().toUpperCase();
        teachingMap.set(rawTitle, t.id);

        const code = extractTeachingCode(t.title);
        if (code) {
          teachingMap.set(code, t.id);
          teachingMap.set(code.replace('.', ''), t.id);
          // Exemple : si en base c'est "R1.08", matcher aussi "R1.08B"
          teachingMap.set(code.replace(/[A-Z]$/, ''), t.id);
        }
      }
    });

    const userMap = new Map<number, { firstName: string; lastName: string }>();
    users.forEach((u) => {
      const firstName = u.firstName ? String(u.firstName).trim().toLowerCase() : '';
      const lastName = u.lastName ? String(u.lastName).trim().toLowerCase() : '';
      userMap.set(u.id, { firstName, lastName });
    });

    const teacherMap = new Map<string, number>();
    teachers.forEach((t) => {
      // Ajuste t.userId ou t.user_id selon le nom exact dans ton modèle
      const targetUserId =
        (t as { userId?: number; user_id?: number }).userId ?? (t as { user_id?: number }).user_id;
      if (targetUserId == null) return;

      const user = userMap.get(targetUserId);
      if (user) {
        const fullNameKey = `${user.lastName}_${user.firstName}`;
        teacherMap.set(fullNameKey, t.id);
        if (user.lastName) {
          teacherMap.set(user.lastName, t.id);
        }
      }
    });

    const missingTeachingsMap = new Map<
      string,
      { rawName: string; cm: number; td: number; tp: number }
    >();

    // On lit le fichier une première fois pour isoler les matières inconnues et sommer leurs heures
    for (const line of rawRows) {
      const cols = line.split(delimiter).map((c) => c.trim());
      if (cols.length < 10) continue;

      const [, , , anneeStr, semaineStr, matiere, hcoursStr, htdStr, htpStr, groupeStr] = cols;
      if (!anneeStr || !semaineStr || !groupeStr || !matiere) continue;

      const csvMatiereCode = extractTeachingCode(matiere);
      const codeWithoutSuffix = csvMatiereCode.replace(/[A-B]$/, '');

      const teachingId = teachingMap.get(csvMatiereCode) ?? teachingMap.get(codeWithoutSuffix);

      // La matière n'existe pas en base : on accumule ses heures
      if (!teachingId) {
        const hcours = parseHours(hcoursStr);
        const htd = parseHours(htdStr);
        const htp = parseHours(htpStr);

        const existing = missingTeachingsMap.get(csvMatiereCode) || {
          rawName: matiere,
          cm: 0,
          td: 0,
          tp: 0,
        };
        existing.cm += hcours;
        existing.td += htd;
        existing.tp += htp;
        missingTeachingsMap.set(csvMatiereCode, existing);
      }
    }

    /////////////////////////////////////////////////////////////////////////////////////
    ///Création des matières manquantes en base
    /////////////////////////////////////////////////////////////////////////////////////
    const createdTeachingsForFront: Array<{
      id: number;
      title: string;
      apogeeCode: string;
    }> = [];

    if (missingTeachingsMap.size > 0) {
      // La colonne tient sur 10 caractères et le code est unique par année : « XXX_ » + le code
      // du CSV déborde (« XXX_PORTFOLIO ») ou se répète une fois tronqué.
      const usedApogeeCodes = new Set(teachings.map((t) => t.apogeeCode));
      const temporaryApogeeCode = (code: string): string => {
        let candidate = `XXX_${code}`.slice(0, 10);
        for (let n = 1; usedApogeeCodes.has(candidate); n++) {
          const suffix = String(n);
          candidate = `XXX_${code}`.slice(0, 10 - suffix.length) + suffix;
        }
        usedApogeeCodes.add(candidate);
        return candidate;
      };

      for (const [code, data] of missingTeachingsMap.entries()) {
        const newTeaching = await this.prisma.teaching.create({
          data: {
            title: data.rawName,
            apogeeCode: temporaryApogeeCode(code), // Code temporaire forçant la modif côté front
            yearId: yearId,
            cmHoursInitial: data.cm,
            tdHoursInitial: data.td,
            tpHoursInitial: data.tp,
            cmRequiresComputers: false,
            tdRequiresComputers: false,
            tpRequiresComputers: true,
          },
        });

        // On injecte la nouvelle matière dans le dictionnaire pour la boucle suivante
        teachingMap.set(code, newTeaching.id);
        teachingMap.set(data.rawName.trim().toUpperCase(), newTeaching.id);

        // On stocke la matière créée pour l'envoyer au front
        createdTeachingsForFront.push({
          id: newTeaching.id,
          title: newTeaching.title,
          apogeeCode: newTeaching.apogeeCode,
        });
      }
    }

    // 2. Traitement et validation des lignes CSV
    const slotsToCreate: Array<{
      weekId: number;
      teachingId: number;
      courseType: 'CM' | 'TD' | 'TP';
      durationMinutes: number;
      promotionId?: number;
      groupId?: number;
      subgroupId?: number;
      teacherId?: number;
    }> = [];

    const matieresInconnues = new Set<string>();

    const weeksInBatch = new Set<number>();

    for (const line of rawRows) {
      const cols = line.split(delimiter).map((c) => c.trim());

      if (cols.length < 10) continue;

      const [nom, prenom, , anneeStr, semaineStr, matiere, hcoursStr, htdStr, htpStr, groupeStr] =
        cols;

      if (!anneeStr) continue;
      if (!semaineStr) continue;
      if (!groupeStr) continue;
      const annee = parseInt(anneeStr, 10);
      const semaine = parseInt(semaineStr, 10);
      const groupe = parseInt(groupeStr, 10);

      const hcours = parseHours(hcoursStr);
      const htd = parseHours(htdStr);
      const htp = parseHours(htpStr);

      let weekId = weekMap.get(semaine);

      /////////////////////////////////////////////////////////////////////////////////////
      ///Création de la semaine si elle n'existe pas en base
      /////////////////////////////////////////////////////////////////////////////////////
      if (!weekId) {
        const newWeek = await this.prisma.week.create({
          data: {
            number: semaine,
            name: `S${semaine}`, // Génère un nom lisible comme "S12"
            yearId: yearId,
          },
        });

        weekId = newWeek.id;
        await applyRecurringRulesToWeek(this.prisma, weekId, yearId);

        // On l'ajoute au dictionnaire pour que les prochaines lignes du CSV
        // utilisent directement l'ID en mémoire sans refaire d'appel à la BDD
        weekMap.set(semaine, weekId);
        weekMap.set(`S${semaine}`, weekId);
      }
      weeksInBatch.add(weekId);

      if (!matiere) continue;

      const csvMatiereCode = extractTeachingCode(matiere);
      const codeWithoutSuffix = csvMatiereCode.replace(/[A-B]$/, '');

      const teachingId = teachingMap.get(csvMatiereCode) ?? teachingMap.get(codeWithoutSuffix);

      if (!teachingId) {
        matieresInconnues.add(matiere);
        continue;
      }

      if (!teachingId) {
        matieresInconnues.add(matiere);
        continue;
      }

      // Déduction du type du cour et de la durée
      let courseType: 'CM' | 'TD' | 'TP';
      let hours: number;
      //Détermine si c'est un CM/TD/TP
      if (hcours > 0) {
        courseType = 'CM';
        hours = hcours;
      } else if (htp > 0) {
        courseType = 'TP';
        hours = htp;
      } else {
        courseType = 'TD';
        hours = htd;
      }
      const durationMinutes = Math.round(hours * 60);
      if (durationMinutes <= 0) continue;

      // Déduction promo / group / subgroup
      let promotionId: number | undefined;
      let groupId: number | undefined;
      let subgroupId: number | undefined;

      const gStr = groupe.toString();

      // 1. CM ou groupe 0 -> Promotion entière
      if (groupe === 0 || courseType === 'CM') {
        promotionId = promoMap.get(annee);
      }
      // 2. TP ou code sur 3 chiffres (ex: "121" -> Promo 1, Groupe 2, Partie A ou B)
      else if (gStr.length >= 3 || courseType === 'TP') {
        const tdDigit = gStr.length >= 2 ? gStr.charAt(1) : gStr.charAt(0);
        const tpDigit = gStr.length >= 3 ? gStr.charAt(2) : '1';
        const tpLetter = tpDigit === '1' ? 'A' : tpDigit === '2' ? 'B' : tpDigit;

        subgroupId = subgroupMap.get(`G${tdDigit}${tpLetter}`);

        // Si sous-groupe non trouvé, on remonte au groupe TD
        if (!subgroupId) {
          groupId =
            groupMap.get(`G${tdDigit}`) ??
            groupMap.get(tdDigit) ??
            groupMap.get(`${annee}_${tdDigit}`);
        }
      }

      // 3. TD / code sur 2 chiffres (ex: "12" -> Promo 1, Groupe 2)
      else if (gStr.length === 2) {
        const tdDigit = gStr.charAt(1); // ex: "12" -> on veut le "2"
        groupId =
          groupMap.get(`G${tdDigit}`) ??
          groupMap.get(tdDigit) ??
          groupMap.get(`${annee}_${tdDigit}`) ??
          groupMap.get(gStr);
      }
      // 4. Code sur 1 chiffre (ex: "2" -> Promo 2)
      else if (gStr.length === 1 && gStr !== '0') {
        groupId =
          groupMap.get(`G${gStr}`) ?? groupMap.get(gStr) ?? groupMap.get(`${annee}_${gStr}`);
      }

      // 5. FILET DE SÉCURITÉ ANTI-CRASH :
      // Si la recherche a échoué, on assigne au moins à la promotion pour ne pas violer la contrainte SQL
      if (!subgroupId && !groupId && !promotionId) {
        promotionId = promoMap.get(annee);
      }

      // Déduction de l'enseignant
      const teacherKey = `${nom?.toLowerCase()}_${prenom?.toLowerCase()}`;
      const teacherId = teacherMap.get(teacherKey);

      slotsToCreate.push({
        weekId,
        teachingId,
        courseType,
        durationMinutes,
        promotionId,
        groupId,
        subgroupId,
        teacherId,
      });
    }

    const weekIdsArray = Array.from(weeksInBatch);

    // 3. Exécution de la transaction : purge ciblée puis insertion
    return this.prisma.$transaction(
      async (tx) => {
        // Supprime les liaisons slots_teachers pour les semaines et matières concernées
        await tx.slotTeacher.deleteMany({
          where: {
            slot: {
              weekId: { in: weekIdsArray },
              teaching: { yearId },
            },
          },
        });

        // B. Supprimer les slots sur le même périmètre
        await tx.slot.deleteMany({
          where: {
            weekId: { in: weekIdsArray },
            teaching: { yearId },
          },
        });

        /*** Crétaion du slot ***/
        //Créer les nouveaux slots et leurs liaisons enseignants
        let insertedSlotsCount = 0;
        for (const slotData of slotsToCreate) {
          try {
            const slot = await tx.slot.create({
              data: {
                weekId: slotData.weekId,
                teachingId: slotData.teachingId,
                courseType: slotData.courseType,
                durationMinutes: slotData.durationMinutes,
                promotionId: slotData.promotionId ?? null,
                groupId: slotData.groupId ?? null,
                subgroupId: slotData.subgroupId ?? null,
                isNeutralized: false,
                isEvaluation: false,
                isReplaced: false,
              },
            });

            if (slotData.teacherId) {
              await tx.slotTeacher.create({
                data: {
                  slotId: slot.id,
                  teacherId: slotData.teacherId,
                },
              });
            }

            insertedSlotsCount++;
          } catch (err) {
            console.error('--- ERREUR PRISMA SUR LE PREMIER SLOT ---');
            console.error(err);
            console.error('--- DONNEES ENVOYEES ---');
            console.error(slotData);
            throw err; // Obligatoire pour stopper la transaction
          }
        }

        return {
          success: true,
          importedCount: insertedSlotsCount,
          weeksImpacted: weekIdsArray.length,
          createdTeachings: createdTeachingsForFront,
        };
      },
      {
        timeout: 30000,
        maxWait: 5000,
      },
    );

    function extractTeachingCode(rawText: string | null | undefined): string {
      if (!rawText) return '';
      let str = rawText.trim().toUpperCase();

      if (str.includes('PORTFOLIO')) return 'PORTFOLIO';

      // Normalise SAÉ / SAE au début
      str = str.replace(/^SA[EÉ]\s*/i, 'S');

      // Capture le code complet : R1.08B, S5A.01, P1.01, R3.10B, etc.
      const match = str.match(/^([A-Z0-9]+(\.[A-Z0-9]+)?)/);
      if (match && match[1]) {
        return match[1];
      }

      return str.split(/\s+/)[0] ?? '';
    }
  }

  /**
   * Qui est déjà pris sur un horaire donné (#169).
   *
   * Le formulaire d'un cours appelle cette route à chaque changement d'enseignant, de salle ou de
   * durée. Elle sert à deux choses : nommer les conflits parmi les choix faits, et signaler tous
   * les occupés de l'horaire pour griser les listes déroulantes.
   *
   * Une salle est « occupée » quand un autre cours la prend, mais aussi quand une de ses
   * indisponibilités strictes (ex. un amphi fermé le lundi matin) recouvre l'horaire demandé : elle
   * est alors grisée comme une salle prise, et l'enregistrement la refuse (#489).
   *
   * Pour un cours, c'est un avertissement, pas un refus : la base accepte volontairement deux cours
   * au même moment, et l'enregistrement reste possible.
   */
  async checkAvailability(input: CheckAvailability): Promise<AvailabilityConflicts> {
    const start = fromTimeOfDay(input.startTime);
    const end = fromTimeOfDay(input.endTime);

    // Les cours du même jour qui débordent sur l'horaire visé. Le chevauchement se calcule en base
    // : un cours gêne s'il commence avant la fin demandée et finit après le début demandé.
    const overlapping = await this.prisma.timetableEntry.findMany({
      where: {
        weekId: input.weekId,
        weekday: input.weekday,
        startTime: { not: null, lt: end },
        ...(input.excludeTimetableEntryId == null
          ? {}
          : { id: { not: input.excludeTimetableEntryId } }),
      },
      select: {
        startTime: true,
        durationMinutes: true,
        // Le public qui occupe la salle, pour dire à qui elle est prise
        group: { select: { name: true } },
        subgroup: { select: { name: true } },
        promotion: { select: { name: true } },
        rooms: { select: { room: { select: { id: true, name: true } } } },
        teachers: {
          select: {
            teacher: {
              select: { id: true, user: { select: { firstName: true, lastName: true } } },
            },
          },
        },
      },
    });

    // La fin d'un cours ne s'exprime pas en SQL (heure de début + durée), le filtre se termine ici.
    // Un cours qui finit pile au début demandé ne gêne pas.
    const startMinutes = toMinutes(start);
    const conflicts = overlapping.filter(
      (entry) =>
        entry.startTime !== null &&
        toMinutes(entry.startTime) + entry.durationMinutes > startMinutes,
    );

    const wantedTeachers = new Set(input.teacherIds);
    const wantedRooms = new Set(input.roomIds);
    const busyTeachers = new Map<number, string>();
    const busyRooms = new Map<number, string>();
    const allBusyTeacherIds = new Set<number>();
    const allBusyRoomIds = new Set<number>();
    const occupants = new Map<number, Set<string>>();

    for (const entry of conflicts) {
      const audience = entry.subgroup?.name ?? entry.group?.name ?? entry.promotion?.name ?? null;
      for (const { teacher } of entry.teachers) {
        allBusyTeacherIds.add(teacher.id);
        if (wantedTeachers.has(teacher.id)) {
          busyTeachers.set(teacher.id, `${teacher.user.lastName} ${teacher.user.firstName}`);
        }
      }
      for (const { room } of entry.rooms) {
        allBusyRoomIds.add(room.id);
        occupants.set(room.id, occupants.get(room.id) ?? new Set());
        if (audience) occupants.get(room.id)?.add(audience);
        if (wantedRooms.has(room.id)) {
          busyRooms.set(room.id, room.name);
        }
      }
    }

    const roomStatuses = new Map<number, RoomBusyStatus>();
    for (const [roomId, publics] of occupants) {
      roomStatuses.set(roomId, {
        roomId,
        kind: 'OCCUPIED',
        detail: publics.size > 0 ? [...publics].join(', ') : null,
      });
    }

    // Salles dont une indisponibilité stricte recouvre l'horaire, du début à la fin du cours. Elle
    // prime sur l'occupation : une salle n'a qu'une cause affichée.
    for (const room of await this.unavailableRooms(input, toMinutes(start), toMinutes(end))) {
      allBusyRoomIds.add(room.id);
      roomStatuses.set(room.id, {
        roomId: room.id,
        kind: 'UNAVAILABLE',
        detail: room.reasons.length > 0 ? room.reasons.join(', ') : null,
      });
      if (wantedRooms.has(room.id)) {
        busyRooms.set(room.id, room.name);
      }
    }

    return {
      busyTeachers: [...busyTeachers.values()],
      busyRooms: [...busyRooms.values()],
      allBusyTeacherIds: [...allBusyTeacherIds],
      allBusyRoomIds: [...allBusyRoomIds],
      roomStatuses: [...roomStatuses.values()],
    };
  }

  /**
   * Salles qu'une indisponibilité stricte rend inutilisables sur [`start`, `end`[ ce jour-là. Même
   * lecture des règles que le contrôle de placement de l'emploi du temps : les plages
   * « disponible » et les exceptions d'une semaine sont interprétées par `toUnavailableRanges`, et
   * les plages seulement souhaitées (flexibles) ne bloquent rien.
   */
  private async unavailableRooms(
    input: CheckAvailability,
    start: number,
    end: number,
  ): Promise<{ id: number; name: string; reasons: string[] }[]> {
    const { yearId } = await this.prisma.week.findUniqueOrThrow({
      where: { id: input.weekId },
      select: { yearId: true },
    });
    const rules = await this.prisma.roomAvailability.findMany({
      where: {
        yearId,
        weekday: input.weekday,
        nature: 'STRICT',
        OR: [{ weekId: null }, { weekId: input.weekId }],
      },
      select: {
        kind: true,
        startTime: true,
        endTime: true,
        recurrent: true,
        weekId: true,
        reason: true,
        room: { select: { id: true, name: true } },
      },
    });

    const byRoom = new Map<number, { room: { id: number; name: string }; rules: typeof rules }>();
    for (const rule of rules) {
      const entry = byRoom.get(rule.room.id) ?? { room: rule.room, rules: [] };
      entry.rules.push(rule);
      byRoom.set(rule.room.id, entry);
    }

    return [...byRoom.values()]
      .filter(({ rules: roomRules }) =>
        toUnavailableRanges(roomRules).some((range) => range.start < end && range.end > start),
      )
      .map(({ room, rules: roomRules }) => ({
        ...room,
        // Motifs des plages « indisponible » qui recouvrent l'horaire (une plage « disponible » qui
        // laisse le reste du jour fermé n'a pas de motif)
        reasons: [
          ...new Set(
            roomRules
              .filter(
                (rule) =>
                  rule.kind === 'UNAVAILABLE' &&
                  rule.reason &&
                  toMinutes(rule.startTime) < end &&
                  toMinutes(rule.endTime) > start,
              )
              .map((rule) => rule.reason as string),
          ),
        ],
      }));
  }
}
