import {BadRequestException, Injectable} from '@nestjs/common';
import type {
  AvailableTeacher,
  CreateSlot,
  PlanningAudience,
  PlanningContent,
  Slot,
  TeachingPlanning,
  UpdateSlot,
} from '@unilim-edt/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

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
    isReplaced: slot.isReplaced,
    weekId: slot.weekId,
    teachingId: slot.teachingId,
    ...(slot.promotionId === null ? {} : { promotionId: slot.promotionId }),
    ...(slot.groupId === null ? {} : { groupId: slot.groupId }),
    ...(slot.subgroupId === null ? {} : { subgroupId: slot.subgroupId }),
  };
}

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {
  }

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
      where: {teachingId: {in: teachingIds}},
      select: {teachingId: true, courseType: true, roomId: true},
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
    await this.prisma.week.findUniqueOrThrow({where: {id: weekId}, select: {id: true}});
    const rows = await this.prisma.slot.findMany({
      where: {weekId},
      include: SLOT_INCLUDE,
      orderBy: {id: 'asc'},
    });
    return this.decorate(rows);
  }

  async get(id: number): Promise<Slot> {
    const row = await this.prisma.slot.findUniqueOrThrow({where: {id}, include: SLOT_INCLUDE});
    return (await this.decorate([row]))[0]!;
  }

  /**
   * Prévisionnel d'un enseignement : ses créneaux semaine par semaine, et ce qu'il reste à
   * placer par rapport au volume horaire annoncé.
   *
   * Chaque semaine est rendue sous la forme qu'attend le calendrier : la promotion porte ses
   * CM, ses groupes portent leurs TD, leurs sous-groupes portent leurs TP. Les publics sans
   * créneau apparaissent quand même, pour que toutes les lignes restent affichées.
   * Référence : legacy CalendarController::getCalendarData.
   */
  async planning(teachingId: number): Promise<TeachingPlanning> {
    const teaching = await this.prisma.teaching.findUniqueOrThrow({
      where: {id: teachingId},
      select: {
        id: true,
        yearId: true,
        periodId: true,
      },
    });

    const [weeks, rows, promotions] = await Promise.all([
      this.prisma.week.findMany({
        where: {yearId: teaching.yearId},
        select: {id: true, name: true, number: true},
        orderBy: {number: 'asc'},
      }),
      this.prisma.slot.findMany({
        where: {teachingId},
        include: SLOT_INCLUDE,
        orderBy: {id: 'asc'},
      }),
      this.prisma.promotion.findMany({
        where: {
          yearId: teaching.yearId,
          // Un enseignement rattaché à une période ne concerne que les promotions qui la suivent.
          ...(teaching.periodId === null
            ? {}
            : {periods: {some: {periodId: teaching.periodId}}}),
        },
        select: {
          id: true,
          name: true,
          groups: {
            select: {id: true, name: true, subgroups: {select: {id: true, name: true}}},
            orderBy: {name: 'asc'},
          },
        },
        orderBy: {name: 'asc'},
      }),
    ]);

    const slots = await this.decorate(rows);

    return {
      teachingId,
      year: {id: teaching.yearId},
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
        isReplaced: input.isReplaced,
        teachers: {create: input.teacherIds.map((teacherId) => ({teacherId}))},
      },
      include: SLOT_INCLUDE,
    });
    return (await this.decorate([row]))[0]!;
  }

  async update(id: number, input: UpdateSlot): Promise<Slot> {
    const data: Prisma.SlotUpdateInput = {};
    if (input.durationMinutes !== undefined) {
      data.durationMinutes = input.durationMinutes;
    }
    if ('substituteTeacherId' in input) {
      data.substituteTeacher =
        input.substituteTeacherId == null
          ? {disconnect: true}
          : {connect: {id: input.substituteTeacherId}};
    }
    if (input.isNeutralized !== undefined) {
      data.isNeutralized = input.isNeutralized;
    }
    if (input.isEvaluation !== undefined) {
      data.isEvaluation = input.isEvaluation;
    }
    if (input.isReplaced !== undefined) {
      data.isReplaced = input.isReplaced;
    }
    if (input.teacherIds !== undefined) {
      data.teachers = {
        deleteMany: {},
        create: input.teacherIds.map((teacherId) => ({teacherId})),
      };
    }

    const row = await this.prisma.slot.update({where: {id}, data, include: SLOT_INCLUDE});
    return (await this.decorate([row]))[0]!;
  }

  /** Supprime un créneau. Le cours placé qui en découle suit (#2). */
  async remove(id: number): Promise<void> {
    await this.prisma.slot.delete({where: {id}});
  }

  /**
   * Enseignants d'une année, avec ce qu'ils ont déjà cette semaine et leur disponibilité
   * déclarée. Sert à choisir qui mettre sur un créneau.
   */
  async availableTeachers(weekId: number, teachingId?: number): Promise<AvailableTeacher[]> {
    const week = await this.prisma.week.findUniqueOrThrow({
      where: {id: weekId},
      select: {id: true, yearId: true},
    });

    const teachers = await this.prisma.teacher.findMany({
      where: {
        yearId: week.yearId,
        ...(teachingId === undefined ? {} : {teachings: {some: {teachingId}}}),
      },
      select: {
        id: true,
        user: {select: {acronym: true, firstName: true, lastName: true}},
        slots: {
          where: {slot: {weekId}},
          select: {slot: {select: {durationMinutes: true}}},
        },
        availabilities: {
          where: {OR: [{weekId: null}, {weekId}]},
          select: {kind: true},
        },
      },
      orderBy: {user: {lastName: 'asc'}},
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

    const parseHours = (val: string | undefined) =>
      parseFloat((val ?? '0').replace(',', '.')) || 0;

    // 1. Préchargement en mémoire des entités de l'année pour éviter les requêtes N+1
    const [weeks, teachings, promotions, teachers, users] = await Promise.all([
      this.prisma.week.findMany({
        where: {yearId},
        select: {id: true, number: true, name: true},
      }),
      this.prisma.teaching.findMany({
        where: {yearId},
        select: {id: true, apogeecode: true},
      }),
      this.prisma.promotion.findMany({
        where: {yearId},
        include: {
          groups: {
            include: {
              subgroups: true,
            },
          },
        },
      }),
      this.prisma.teacher.findMany({
        where: { yearId: yearId},
        select: {
          id: true,
          userId: true,
        },
      }),
      this.prisma.user.findMany({
        select: {id: true, first_name: true, last_name: true}
      })
    ]);

    // Dictionnaires de lookup rapide
    const promoMap = new Map<number, number>();
    const groupMap = new Map<string, number>();
    const subgroupMap = new Map<string, number>();

    promotions.forEach((p, idx) => {
      // Mapping promotion (par index 1, 2, 3 et par son propre ID)
      promoMap.set(idx + 1, p.id);
      promoMap.set(p.id, p.id);

      if (Array.isArray(p.groups)) {
        p.groups.forEach((g) => {
          const gName = String(g.name ?? '').trim().toUpperCase();
          if (!gName) return;

          // "1_TD1" et "TD1" -> groupId
          groupMap.set(`${idx + 1}_${gName}`, g.id);
          groupMap.set(gName, g.id);

          // Traitement des sous-groupes rattachés au groupe
          if (Array.isArray(g.subgroups)) {
            g.subgroups.forEach((sg) => {
              const rawSgName = String(sg.name ?? '').trim().toUpperCase();
              if (!rawSgName) return;
              // 1. Clé brute en base (ex: "G1A" )
              subgroupMap.set(rawSgName, sg.id);
            });
          }
        });
      }
    });

    // Dictionnaire : numéro ou nom de semaine -> weekId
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
      if (t.apogeecode) {
        teachingMap.set(String(t.apogeecode).trim().toUpperCase(), t.id);
      }
    });

    const userMap = new Map<number, { firstName: string; lastName: string }>();
    users.forEach((u) => {
      const firstName = u.first_name ? String(u.first_name).trim().toLowerCase() : '';
      const lastName = u.last_name ? String(u.last_name).trim().toLowerCase() : '';
      userMap.set(u.id, {firstName, lastName});
    });

    const teacherMap = new Map<string, number>();
    teachers.forEach((t) => {
      // Ajuste t.userId ou t.user_id selon le nom exact dans ton modèle
      const targetUserId = (t as { userId?: number; user_id?: number }).userId ?? (t as { user_id?: number }).user_id;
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

    const weeksInBatch = new Set<number>();

    for (const line of rawRows) {
      const cols = line.split(delimiter).map((c) => c.trim());
      if (cols.length < 10) continue;

      const [nom, prenom, , anneeStr, semaineStr,
        matiere, hcoursStr, htdStr,
        htpStr, groupeStr] = cols;

      if (!anneeStr) continue;
      if (!semaineStr) continue;
      if (!groupeStr) continue;
      const annee = parseInt(anneeStr, 10);
      const semaine = parseInt(semaineStr, 10);
      const groupe = parseInt(groupeStr, 10);

      const hcours = parseHours(hcoursStr);
      const htd = parseHours(htdStr);
      const htp = parseHours(htpStr);

      const weekId = weekMap.get(semaine);
      if (!weekId) continue;
      weeksInBatch.add(weekId);

      if (!matiere) continue;
      const teachingId = teachingMap.get(matiere.toUpperCase());
      if (!teachingId) continue;

      // Déduction du type et de la durée
      let courseType: "CM" | "TD" | "TP";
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

      // Déduction de l'audience
      let promotionId: number | undefined;
      let groupId: number | undefined;
      let subgroupId: number | undefined;

      const gStr = groupe.toString();
      if (groupe === 0) {
        promotionId = promoMap.get(annee);
      } else if (gStr.length === 2) {
        groupId = groupMap.get(`${annee}_${gStr}`);
      } else if (gStr.length === 3) {
        subgroupId = subgroupMap.get(gStr);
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
    return this.prisma.$transaction(async (tx) => {
      // A. Supprimer les liaisons slots_teachers pour les semaines et matières concernées
      await tx.slotTeacher.deleteMany({
        where: {
          slot: {
            weekId: {in: weekIdsArray},
            teaching: {yearId},
          },
        },
      });

      // B. Supprimer les slots sur le même périmètre
      await tx.slot.deleteMany({
        where: {
          weekId: {in: weekIdsArray},
          teaching: {yearId},
        },
      });

      /*** pas sur sur la crétaion du slot ***/
        // C. Créer les nouveaux slots et leurs liaisons enseignants
      let insertedSlotsCount = 0;
      for (const slotData of slotsToCreate) {
        const slot = await tx.slot.create({
          data: {
            weekId: slotData.weekId,
            teachingId: slotData.teachingId,
            courseType: slotData.courseType,
            durationMinutes: slotData.durationMinutes,
            promotionId: slotData.promotionId,
            groupId: slotData.groupId,
            subgroupId: slotData.subgroupId,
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
      }

      return {
        success: true,
        importedCount: insertedSlotsCount,
        weeksImpacted: weekIdsArray.length,
      };
    });
  }
}
