import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LOCK_WITHOUT_PLACEMENT_MESSAGE,
  PLACEMENT_CONFIRMATION_MESSAGE,
  POSTPONED_COPY_MESSAGE,
  POSTPONED_REFERENCE_MESSAGE,
  SATURDAY_CLOSING_TIME,
  timeOfDayToMinutes,
  dureeReservee,
  type CreateTimetableEntry,
  type ListTimetableEntriesQuery,
  type PlacementOptionsResponse,
  type TimetableEntry,
  type TimetablePostponement,
  type UpdateTimetableEntry,
  type WaitingCounts,
  type CourseType,
} from '@unilim-edt/shared';
import {
  type AvailabilityRule,
  type MinuteRange,
  toUnavailableRanges,
} from '../../common/availability';
import { fromTimeOfDay, toTimeOfDay } from '../../common/mappers';
import { withWeekLock } from '../../common/week-lock';
import type { Prisma } from '../../generated/prisma/client';
import { Weekday } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Une copie reportée garde les informations de son original : public, enseignants, durée et
 * nature du cours. Renvoie vrai si la modification en change une (renvoyer la valeur actuelle,
 * comme le fait l'écran de modification, n'est pas un changement).
 */
function changesPostponedCopyIdentity(
  existing: {
    groupId: number | null;
    subgroupId: number | null;
    durationMinutes: number;
    isNeutralized: boolean;
    isEvaluation: boolean;
    isAutonomous: boolean;
    isReplaced: boolean;
    teachers: { teacherId: number }[];
  },
  input: UpdateTimetableEntry,
): boolean {
  const differs = <T>(sent: T | undefined, current: T) => sent !== undefined && sent !== current;
  const sentTeachers = input.teacherIds === undefined ? null : [...new Set(input.teacherIds)];
  const currentTeachers = new Set(existing.teachers.map(({ teacherId }) => teacherId));
  return (
    differs(input.durationMinutes, existing.durationMinutes) ||
    differs(input.isNeutralized, existing.isNeutralized) ||
    differs(input.isEvaluation, existing.isEvaluation) ||
    differs(input.isAutonomous, existing.isAutonomous) ||
    differs(input.isReplaced, existing.isReplaced) ||
    ('groupId' in input && (input.groupId ?? null) !== existing.groupId) ||
    ('subgroupId' in input && (input.subgroupId ?? null) !== existing.subgroupId) ||
    (sentTeachers !== null &&
      (sentTeachers.length !== currentTeachers.size ||
        sentTeachers.some((id) => !currentTeachers.has(id))))
  );
}

/** Ce qu'il faut savoir de l'autre cours d'un report : où il est, et où il est placé. */
const POSTPONEMENT_SELECT = {
  id: true,
  weekId: true,
  weekday: true,
  startTime: true,
  durationMinutes: true,
  week: { select: { name: true } },
} satisfies Prisma.TimetableEntrySelect;

type PostponedEntry = Prisma.TimetableEntryGetPayload<{ select: typeof POSTPONEMENT_SELECT }>;

const ENTRY_INCLUDE = {
  teaching: { select: { id: true, title: true, apogeeCode: true } },
  promotion: { select: { id: true, name: true } },
  group: { select: { id: true, name: true } },
  subgroup: { select: { id: true, name: true } },
  rooms: { select: { room: { select: { id: true, name: true } } } },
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
  slot: {
    select: {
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
      substituteTeacher: {
        select: {
          id: true,
          user: { select: { acronym: true, firstName: true, lastName: true } },
        },
      },
    },
  },
  postponedTo: { select: POSTPONEMENT_SELECT },
  postponedFrom: { select: POSTPONEMENT_SELECT },
} satisfies Prisma.TimetableEntryInclude;

/** Pas de la grille : un cours commence et dure par tranches de 30 min. */
const SLOT_MINUTES = 30;
/** Ouverture de l'établissement (08:00), tous les jours. */
const OPENING_MINUTES = 8 * 60;
/** Fermeture du lundi au vendredi (19:30). */
const WEEKDAY_CLOSING_MINUTES = 19 * 60 + 30;
/** Fermeture du samedi (13:00), commune avec le front et le solveur (#232). */
const SATURDAY_CLOSING_MINUTES = timeOfDayToMinutes(SATURDAY_CLOSING_TIME);

type EntryRow = Prisma.TimetableEntryGetPayload<{ include: typeof ENTRY_INCLUDE }>;

function toEntry(row: EntryRow): TimetableEntry {
  const teachers =
    row.teachers.length > 0
      ? row.teachers.map((link) => ({
          id: link.teacher.id,
          acronym: link.teacher.user.acronym ?? '',
          firstName: link.teacher.user.firstName,
          lastName: link.teacher.user.lastName,
        }))
      : (() => {
          const slotTeachers = (row.slot?.teachers ?? []).map((link) => ({
            id: link.teacher.id,
            acronym: link.teacher.user.acronym ?? '',
            firstName: link.teacher.user.firstName,
            lastName: link.teacher.user.lastName,
          }));
          if (row.slot?.substituteTeacher) {
            const sub = row.slot.substituteTeacher;
            if (!slotTeachers.some((t) => t.id === sub.id)) {
              slotTeachers.push({
                id: sub.id,
                acronym: sub.user.acronym ?? '',
                firstName: sub.user.firstName,
                lastName: sub.user.lastName,
              });
            }
          }
          return slotTeachers;
        })();

  return {
    id: row.id,
    weekId: row.weekId,
    slotId: row.slotId,
    teachingId: row.teachingId,
    teaching: row.teaching,
    courseType: row.courseType,
    promotionId: row.promotionId,
    promotion: row.promotion,
    groupId: row.groupId,
    subgroupId: row.subgroupId,
    group: row.group,
    subgroup: row.subgroup,
    weekday: row.weekday,
    startTime: row.startTime === null ? null : toTimeOfDay(row.startTime),
    durationMinutes: row.durationMinutes,
    isNeutralized: row.isNeutralized,
    isEvaluation: row.isEvaluation,
    isAutonomous: row.isAutonomous,
    isLocked: row.isLocked,
    unplacedReason: row.unplacedReason,
    isReplaced: row.isReplaced,
    postponement: toPostponement(row),
    rooms: row.rooms.map((link) => link.room),
    teachers,
  };
}

/** Ce qu'il faut savoir de l'autre cours d'un report : sa semaine et, s'il est placé, son créneau. */
function postponementOf(
  role: TimetablePostponement['role'],
  other: PostponedEntry,
): TimetablePostponement {
  return {
    role,
    entryId: other.id,
    weekId: other.weekId,
    weekName: other.week.name,
    weekday: other.weekday,
    startTime: other.startTime === null ? null : toTimeOfDay(other.startTime),
    durationMinutes: other.durationMinutes,
  };
}

/** Une référence désigne sa copie (`postponedTo`) ; une copie désigne sa référence (`postponedFrom`). */
function toPostponement(row: EntryRow): TimetablePostponement | null {
  if (row.postponedTo) return postponementOf('REFERENCE', row.postponedTo);
  if (row.postponedFrom) return postponementOf('COPY', row.postponedFrom);
  return null;
}

@Injectable()
export class TimetableService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Cours placés d'une semaine pour un public donné ou pour un enseignant.
   *
   * Un groupe voit ses propres cours et ceux de sa promotion ; un sous-groupe voit les siens,
   * ceux de son groupe et ceux de sa promotion. C'est ce que l'ancienne application faisait,
   * et c'est ce qu'attend la grille : un étudiant de sous-groupe suit bien les CM de sa
   * promotion et les TD de son groupe.
   * Un enseignant voit tous les cours où il est assigné, toutes promotions confondues.
   */
  async list(query: ListTimetableEntriesQuery): Promise<TimetableEntry[]> {
    if (query.teacherId !== undefined) {
      const rows = await this.prisma.timetableEntry.findMany({
        where: {
          ...(query.weekId !== undefined ? { weekId: query.weekId } : {}),
          OR: [
            { teachers: { some: { teacherId: query.teacherId } } },
            {
              teachers: { none: {} },
              slot: {
                OR: [
                  { teachers: { some: { teacherId: query.teacherId } } },
                  { substituteTeacherId: query.teacherId },
                ],
              },
            },
          ],
        },
        include: ENTRY_INCLUDE,
        orderBy: [{ weekId: 'asc' }, { weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
      });
      return rows.map(toEntry);
    }

    const audience = await this.audienceFilter(query);
    const rows = await this.prisma.timetableEntry.findMany({
      where: { weekId: query.weekId, ...audience },
      include: ENTRY_INCLUDE,
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toEntry);
  }

  private async audienceFilter(
    query: ListTimetableEntriesQuery,
  ): Promise<Prisma.TimetableEntryWhereInput> {
    if (query.promotionId !== undefined) {
      return { promotionId: query.promotionId };
    }

    if (query.groupId !== undefined) {
      const group = await this.prisma.group.findUniqueOrThrow({
        where: { id: query.groupId },
        select: { id: true, promotionId: true },
      });
      return {
        OR: [
          { groupId: group.id },
          { promotionId: group.promotionId, groupId: null, subgroupId: null },
        ],
      };
    }

    const subgroup = await this.prisma.subgroup.findUniqueOrThrow({
      where: { id: query.subgroupId },
      select: { id: true, group: { select: { id: true, promotionId: true } } },
    });
    return {
      OR: [
        { subgroupId: subgroup.id },
        { groupId: subgroup.group.id, subgroupId: null },
        { promotionId: subgroup.group.promotionId, groupId: null, subgroupId: null },
      ],
    };
  }

  async get(id: number): Promise<TimetableEntry> {
    const row = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  /** Ajoute un cours à la main, posé dans la grille ou non. */
  async create(weekId: number, input: CreateTimetableEntry): Promise<TimetableEntry> {
    await this.prisma.week.findUniqueOrThrow({ where: { id: weekId }, select: { id: true } });

    assertDurationOnGrid(input.durationMinutes);

    assertAudienceMatchesType(input.courseType, input.groupId, input.subgroupId);
    const { audience } = await this.resolveAudience(
      input.promotionId,
      input.groupId ?? null,
      input.subgroupId ?? null,
    );

    const weekday = input.weekday ?? null;
    const startTime = input.startTime == null ? null : fromTimeOfDay(input.startTime);

    const write = (db: Prisma.TransactionClient) =>
      db.timetableEntry.create({
        data: {
          weekId,
          promotionId: input.promotionId,
          groupId: input.groupId ?? null,
          subgroupId: input.subgroupId ?? null,
          teachingId: input.teachingId,
          courseType: input.courseType,
          durationMinutes: input.durationMinutes,
          weekday: weekday,
          startTime: startTime,
          isNeutralized: input.isNeutralized,
          isEvaluation: input.isEvaluation,
          isAutonomous: input.isAutonomous,
          isLocked: input.isLocked,
          isReplaced: input.isReplaced,
          rooms: { create: input.roomIds.map((roomId) => ({ roomId })) },
          teachers: { create: input.teacherIds.map((teacherId) => ({ teacherId })) },
        },
        include: ENTRY_INCLUDE,
      });

    // Un cours en attente ne réserve rien : il s'écrit sans verrou
    if (weekday === null || startTime === null) {
      return toEntry(await write(this.prisma));
    }

    // Un cours posé directement dans la grille passe par les mêmes contrôles qu'un déplacement.
    // La semaine est lue puis écrite sous son verrou : une réservation prise entre-temps est vue.
    const target = await this.newEntryPlacementTarget(input, audience);
    const row = await withWeekLock(this.prisma, weekId, async (tx) => {
      const context = await this.buildPlacementContext(tx, weekId, target);
      // Le corps d'un ajout ne porte pas de `force` : une règle qu'on pourrait passer outre refuse aussi
      assertPlacementAllowed(context, weekday, startTime, { confirmable: false });
      return write(tx);
    });
    return toEntry(row);
  }

  /** Duplique un cours à la main, et le met dans la zone d'attente. */
  async duplicate(id: number, targetWeekId?: number): Promise<TimetableEntry> {
    const source = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: {
        rooms: { select: { roomId: true } },
        teachers: { select: { teacherId: true } },
        slot: { select: { teachers: { select: { teacherId: true } }, substituteTeacherId: true } },
      },
    });

    // La copie n'est rattachée à aucun créneau : sans enseignant direct, elle reprend ceux du
    // créneau de l'original (et son remplaçant), comme le fait l'affichage depuis #335
    const teacherIds =
      source.teachers.length > 0
        ? source.teachers.map(({ teacherId }) => teacherId)
        : [
            ...(source.slot?.teachers.map(({ teacherId }) => teacherId) ?? []),
            ...(source.slot?.substituteTeacherId ? [source.slot.substituteTeacherId] : []),
          ];

    const row = await this.prisma.timetableEntry.create({
      data: {
        weekId: targetWeekId ?? source.weekId,
        promotionId: source.promotionId,
        groupId: source.groupId,
        subgroupId: source.subgroupId,
        teachingId: source.teachingId,
        courseType: source.courseType,
        durationMinutes: source.durationMinutes,
        weekday: null,
        startTime: null,
        isNeutralized: source.isNeutralized,
        isEvaluation: source.isEvaluation,
        isAutonomous: source.isAutonomous,
        isLocked: false,
        isReplaced: source.isReplaced,
        rooms: { create: source.rooms.map(({ roomId }) => ({ roomId })) },
        // Le remplaçant peut déjà figurer parmi les enseignants : un lien en double serait refusé
        teachers: { create: [...new Set(teacherIds)].map((teacherId) => ({ teacherId })) },
      },
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  /**
   * Casse un TD en autonomie sans enseignant en autant de TP que le groupe compte de
   * sous-groupes actifs : le premier sous-groupe reprend le créneau d'origine en TP, les suivants
   * sont ajoutés dans la zone d'attente.
   */
  async splitToTp(id: number): Promise<TimetableEntry[]> {
    return this.prisma.$transaction(async (tx) => {
      const source = await tx.timetableEntry.findUnique({
        where: { id },
        include: {
          teachers: { select: { teacherId: true } },
          slot: {
            select: { teachers: { select: { teacherId: true } }, substituteTeacherId: true },
          },
          postponedFrom: { select: { id: true } },
          postponedTo: { select: { id: true } },
        },
      });
      if (!source) {
        throw new NotFoundException(`Cours ${id} introuvable.`);
      }
      if (source.postponedFrom) {
        throw new BadRequestException('Un cours reporté ne peut pas être cassé en TP.');
      }
      if (source.postponedTo) {
        throw new BadRequestException(
          'Un cours ayant un report en cours ne peut pas être cassé en TP.',
        );
      }
      if (source.courseType !== 'TD') {
        throw new BadRequestException('Seul un cours de TD peut être cassé en TP.');
      }
      if (source.isEvaluation) {
        throw new BadRequestException('Une évaluation ne peut pas être cassée en TP.');
      }
      if (source.groupId === null || source.subgroupId !== null) {
        throw new BadRequestException(
          'Ce TD doit être rattaché à un groupe pour être cassé en TP.',
        );
      }
      const hasTeachers =
        source.teachers.length > 0 ||
        (source.slot?.teachers.length ?? 0) > 0 ||
        Boolean(source.slot?.substituteTeacherId);
      if (hasTeachers) {
        throw new BadRequestException('Un TD avec enseignant ne peut pas être cassé en TP.');
      }
      if (!source.isAutonomous) {
        throw new BadRequestException('Seul un TD en autonomie peut être cassé en TP.');
      }

      const subgroups = await tx.subgroup.findMany({
        where: { groupId: source.groupId },
        orderBy: { name: 'asc' },
        select: { id: true },
      });
      const [firstSubgroup, ...otherSubgroups] = subgroups;
      if (!firstSubgroup || otherSubgroups.length === 0) {
        throw new BadRequestException(
          'Ce groupe doit contenir au moins deux sous-groupes actifs pour être cassé en TP.',
        );
      }

      const updatedFirst = await tx.timetableEntry.update({
        where: { id },
        data: {
          courseType: 'TP',
          groupId: null,
          subgroupId: firstSubgroup.id,
          isAutonomous: true,
        },
        include: ENTRY_INCLUDE,
      });

      const createdOthers = await Promise.all(
        otherSubgroups.map((subgroup) =>
          tx.timetableEntry.create({
            data: {
              weekId: source.weekId,
              promotionId: source.promotionId,
              groupId: null,
              subgroupId: subgroup.id,
              teachingId: source.teachingId,
              courseType: 'TP',
              durationMinutes: source.durationMinutes,
              weekday: null,
              startTime: null,
              isNeutralized: source.isNeutralized,
              isEvaluation: false,
              isAutonomous: true,
              isLocked: false,
              isReplaced: source.isReplaced,
            },
            include: ENTRY_INCLUDE,
          }),
        ),
      );

      return [updatedFirst, ...createdOthers].map(toEntry);
    });
  }

  /**
   * Reporte un cours en attente à une autre semaine : une copie, en attente aussi, est créée dans
   * la semaine cible et le cours d'origine reste en place comme référence, gelée tant que la copie
   * existe. Seul un cours en attente est reportable, une copie ne l'est pas (pas de report de
   * report : on supprime la copie, ce qui dégèle la référence, puis on reporte de nouveau).
   */
  async postpone(id: number, targetWeekId: number): Promise<TimetableEntry> {
    const source = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: {
        week: { select: { yearId: true } },
        postponedFrom: { select: { id: true } },
      },
    });

    if (source.weekday !== null) {
      throw new ConflictException(
        'Seul un cours en attente peut être reporté : retirez-le d’abord de la grille.',
      );
    }
    if (source.postponedToId) {
      throw new ConflictException(POSTPONED_REFERENCE_MESSAGE);
    }
    if (source.postponedFrom) {
      throw new ConflictException(
        'Ce cours est déjà une copie : supprimez-la pour reporter l’original ailleurs.',
      );
    }
    if (targetWeekId === source.weekId) {
      throw new BadRequestException('Choisissez une autre semaine que celle du cours.');
    }
    const target = await this.prisma.week.findUnique({
      where: { id: targetWeekId },
      select: { yearId: true },
    });
    if (!target || target.yearId !== source.week.yearId) {
      throw new NotFoundException('Semaine introuvable pour cette année.');
    }

    const copy = await this.duplicate(id, targetWeekId);
    await this.prisma.timetableEntry.update({
      where: { id },
      data: { postponedToId: copy.id },
    });
    return this.get(copy.id);
  }

  async update(id: number, input: UpdateTimetableEntry): Promise<TimetableEntry> {
    // La semaine d'un cours ne change jamais : on peut la lire avant de prendre son verrou
    const { weekId } = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      select: { weekId: true },
    });
    return withWeekLock(this.prisma, weekId, (tx) => this.updateWithinLock(tx, id, input));
  }

  /** Modifie un cours, la semaine étant verrouillée : tout ce qui est lu ici est à jour. */
  private async updateWithinLock(
    db: Prisma.TransactionClient,
    id: number,
    input: UpdateTimetableEntry,
  ): Promise<TimetableEntry> {
    // Relu sous le verrou : une modification simultanée du même cours est déjà enregistrée
    const existing = await db.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: {
        postponedFrom: { select: { id: true } },
        teachers: { select: { teacherId: true } },
      },
    });
    if (existing.postponedToId) {
      throw new ConflictException(POSTPONED_REFERENCE_MESSAGE);
    }
    // Une copie garde les informations de son original : seuls son placement et ses salles changent
    if (existing.postponedFrom) {
      if (changesPostponedCopyIdentity(existing, input)) {
        throw new ConflictException(POSTPONED_COPY_MESSAGE);
      }
    }

    // Vérifiée avant le placement : une durée invalide n'a pas à être évaluée
    if (input.durationMinutes !== undefined) {
      assertDurationOnGrid(input.durationMinutes);
    }

    const targetWeekday = 'weekday' in input ? input.weekday : existing.weekday;
    const targetStartTime =
      'startTime' in input
        ? input.startTime
        : existing.startTime
          ? toTimeOfDay(existing.startTime)
          : null;
    const isPlaced = targetWeekday != null && targetStartTime != null;

    if (input.isLocked === true && !isPlaced) {
      throw new BadRequestException(LOCK_WITHOUT_PLACEMENT_MESSAGE);
    }

    // Changer de public : le nouveau doit être de la même promotion que le cours
    const changesAudience = 'groupId' in input || 'subgroupId' in input;
    const newAudience = changesAudience
      ? await this.resolveAudience(
          existing.promotionId,
          input.groupId ?? null,
          input.subgroupId ?? null,
        )
      : undefined;
    if (newAudience) {
      assertAudienceMatchesType(existing.courseType, newAudience.groupId, newAudience.subgroupId);
    }

    // Seul un changement qui touche au placement le revérifie : cocher « évaluation » sur un
    // cours déjà posé ne doit pas être refusé (#304). Un autre public peut avoir cours au même
    // moment : il compte comme un changement de placement.
    const changesPlacement =
      changesAudience ||
      'weekday' in input ||
      'startTime' in input ||
      input.durationMinutes !== undefined ||
      input.teacherIds !== undefined ||
      input.roomIds !== undefined ||
      // Cocher « Évaluation » étend le créneau occupé jusqu'à la fin du tiers temps : ça
      // peut, à lui seul, rendre un placement déjà posé impossible.
      input.isEvaluation !== undefined;

    if (
      changesPlacement &&
      targetWeekday !== null &&
      targetWeekday !== undefined &&
      targetStartTime !== null &&
      targetStartTime !== undefined
    ) {
      // On évalue le créneau avec la durée, les enseignants et les salles demandés
      const context = await this.loadPlacementContext(db, existing.weekId, id, {
        ...input,
        audience: newAudience?.audience,
      });
      assertPlacementAllowed(context, targetWeekday, fromTimeOfDay(targetStartTime), {
        confirmable: true,
        force: input.force,
      });
    }

    const data: Prisma.TimetableEntryUpdateInput = {};
    if ('weekday' in input) {
      data.weekday = input.weekday ?? null;
    }
    if ('startTime' in input) {
      data.startTime = input.startTime == null ? null : fromTimeOfDay(input.startTime);
    }
    if (input.durationMinutes !== undefined) {
      data.durationMinutes = input.durationMinutes;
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
    if (input.isLocked !== undefined) {
      data.isLocked = input.isLocked;
    }
    if (!isPlaced) {
      // Un cours remis en attente n'a plus d'emplacement à figer : il perd son verrou.
      data.isLocked = false;
    } else if ('weekday' in input) {
      // Un cours qu'on pose dans la grille n'a plus de motif de refus de la génération.
      data.unplacedReason = null;
    }
    if (input.isReplaced !== undefined) {
      data.isReplaced = input.isReplaced;
    }
    if (newAudience) {
      data.group = newAudience.groupId
        ? { connect: { id: newAudience.groupId } }
        : { disconnect: true };
      data.subgroup = newAudience.subgroupId
        ? { connect: { id: newAudience.subgroupId } }
        : { disconnect: true };
    }
    if (input.roomIds !== undefined) {
      data.rooms = { deleteMany: {}, create: input.roomIds.map((roomId) => ({ roomId })) };
    }
    if (input.teacherIds !== undefined) {
      data.teachers = {
        deleteMany: {},
        create: input.teacherIds.map((teacherId) => ({ teacherId })),
      };
    }

    const row = await db.timetableEntry.update({
      where: { id },
      data,
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  async remove(id: number): Promise<void> {
    const existing = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      select: { postponedToId: true },
    });
    if (existing.postponedToId) {
      throw new ConflictException(POSTPONED_REFERENCE_MESSAGE);
    }
    await this.prisma.timetableEntry.delete({ where: { id } });
  }

  /**
   * Nombre de cours en attente (sans jour ni heure) d'une semaine, par public.
   *
   * Chaque public compte ce que la zone d'attente affiche quand on le choisit (mêmes règles que
   * `audienceFilter`) : une promotion, tous ses cours ; un groupe, les siens et ceux de sa
   * promotion ; un sous-groupe, les siens, ceux de son groupe et ceux de sa promotion. Un même
   * cours compte donc pour plusieurs publics, et les nombres ne s'additionnent pas.
   */
  async waitingCounts(weekId: number): Promise<WaitingCounts> {
    const week = await this.prisma.week.findUniqueOrThrow({
      where: { id: weekId },
      select: { yearId: true },
    });

    const [rows, groups] = await Promise.all([
      this.prisma.timetableEntry.groupBy({
        by: ['promotionId', 'groupId', 'subgroupId'],
        // Une référence reportée ne compte plus : seule sa copie est à placer
        where: { weekId, weekday: null, postponedToId: null },
        _count: { _all: true },
      }),
      this.prisma.group.findMany({
        where: { promotion: { yearId: week.yearId } },
        select: { id: true, promotionId: true, subgroups: { select: { id: true } } },
      }),
    ]);

    // Cours de toute la promotion, d'un groupe (hors sous-groupes) et d'un sous-groupe
    const byPromotion = new Map<number, number>();
    const promotionWide = new Map<number, number>();
    const byGroup = new Map<number, number>();
    const groupOnly = new Map<number, number>();
    const bySubgroup = new Map<number, number>();
    const add = (map: Map<number, number>, id: number, count: number) =>
      map.set(id, (map.get(id) ?? 0) + count);
    for (const row of rows) {
      const count = row._count._all;
      add(byPromotion, row.promotionId, count);
      if (row.groupId !== null) add(byGroup, row.groupId, count);
      if (row.subgroupId !== null) add(bySubgroup, row.subgroupId, count);
      if (row.groupId !== null && row.subgroupId === null) add(groupOnly, row.groupId, count);
      if (row.groupId === null && row.subgroupId === null) {
        add(promotionWide, row.promotionId, count);
      }
    }

    const counts: WaitingCounts = { promotions: {}, groups: {}, subgroups: {} };
    const put = (target: Record<string, number>, id: number, count: number) => {
      if (count > 0) target[id] = count;
    };
    for (const [promotionId, count] of byPromotion) put(counts.promotions, promotionId, count);
    for (const group of groups) {
      const promotion = promotionWide.get(group.promotionId) ?? 0;
      put(counts.groups, group.id, (byGroup.get(group.id) ?? 0) + promotion);
      const parent = groupOnly.get(group.id) ?? 0;
      for (const subgroup of group.subgroups) {
        put(counts.subgroups, subgroup.id, (bySubgroup.get(subgroup.id) ?? 0) + parent + promotion);
      }
    }
    return counts;
  }

  /**
   * Plages où un cours peut être déplacé dans une semaine (#58).
   *
   * Évalue pour chaque créneau de 30 min les contraintes suivantes :
   * - Horaires autorisés de l'établissement (8h00 - 19h30 la semaine, 8h00 - 12h00 le samedi)
   * - Pause repas obligatoire d'au moins 1h continue entre 12h00 et 14h00 (étudiants et enseignants)
   * - Pas de conflit d'étudiants (ex. un CM et un TD de la même promotion ne peuvent avoir lieu en même temps)
   * - Un enseignant ne peut pas avoir deux cours en même temps
   * - Indisponibilités strictes des enseignants (règles UNAVAILABLE et AVAILABLE)
   * - Salles disponibles (si le cours est assigné à des salles)
   *
   * `reasons` explique chaque créneau refusé par la première règle enfreinte (#312).
   */
  async placementOptions(weekId: number, timetableId: number): Promise<PlacementOptionsResponse> {
    // Simple affichage : lu sans verrou
    const context = await this.loadPlacementContext(this.prisma, weekId, timetableId);
    const availability: Record<number, Record<string, boolean>> = {};
    const reasons: Record<number, Record<string, string>> = {};
    const forceable: Record<number, Record<string, true>> = {};

    EVALUATED_WEEKDAYS.forEach((weekday, dayIndex) => {
      const dayAvailability: Record<string, boolean> = {};
      const dayReasons: Record<string, string> = {};
      const dayForceable: Record<string, true> = {};
      availability[dayIndex] = dayAvailability;
      reasons[dayIndex] = dayReasons;
      forceable[dayIndex] = dayForceable;

      // Derniers débuts proposés : 19:00 en semaine, 12:30 le samedi
      const closingMinutes = closingMinutesOf(weekday);
      for (
        let startMinutes = OPENING_MINUTES;
        startMinutes < closingMinutes;
        startMinutes += SLOT_MINUTES
      ) {
        const time = formatMinutes(startMinutes);
        const violations = findViolations(context, weekday, startMinutes);
        const [firstViolation] = violations;
        dayAvailability[time] = firstViolation === undefined;
        if (firstViolation !== undefined) {
          dayReasons[time] = firstViolation.message;
          if (violations.every((violation) => violation.forceable)) {
            dayForceable[time] = true;
          }
        }
      }
    });

    return { availability, reasons, forceable, duration: context.duration };
  }

  /**
   * Charge le cours visé, les autres cours posés de la semaine et les indisponibilités utiles.
   * `overrides` remplace la durée, les enseignants ou les salles enregistrés par ceux d'une
   * modification pas encore enregistrée.
   */
  private async loadPlacementContext(
    db: Prisma.TransactionClient,
    weekId: number,
    timetableId: number,
    overrides: PlacementOverrides = {},
  ): Promise<PlacementContext> {
    const targetEntry = await db.timetableEntry.findUnique({
      where: { id: timetableId },
      include: {
        teachers: {
          select: { teacher: { select: { id: true, user: { select: { acronym: true } } } } },
        },
        rooms: { select: { room: { select: { id: true, name: true } } } },
        subgroup: { select: { groupId: true } },
        teaching: { select: { yearId: true } },
        slot: {
          select: {
            teachers: {
              select: { teacher: { select: { id: true, user: { select: { acronym: true } } } } },
            },
            substituteTeacher: { select: { id: true, user: { select: { acronym: true } } } },
          },
        },
      },
    });

    if (!targetEntry) {
      throw new NotFoundException('Créneau introuvable');
    }

    if (targetEntry.weekId !== weekId) {
      throw new BadRequestException('Le créneau n’appartient pas à la semaine indiquée.');
    }

    // Nouveaux enseignants s'ils sont fournis, sinon ceux du cours (avec repli sur slot si nécessaire)
    const teachers =
      overrides.teacherIds !== undefined
        ? await this.findTeachers(overrides.teacherIds)
        : targetEntry.teachers.length > 0
          ? targetEntry.teachers.map((link) => ({
              id: link.teacher.id,
              acronym: link.teacher.user.acronym,
            }))
          : [
              ...(targetEntry.slot?.teachers.map((link) => ({
                id: link.teacher.id,
                acronym: link.teacher.user.acronym,
              })) ?? []),
              ...(targetEntry.slot?.substituteTeacher
                ? [
                    {
                      id: targetEntry.slot.substituteTeacher.id,
                      acronym: targetEntry.slot.substituteTeacher.user.acronym,
                    },
                  ]
                : []),
            ];

    // Nouvelles salles si elles sont fournies, sinon celles du cours
    const rooms =
      overrides.roomIds !== undefined
        ? await this.findRooms(overrides.roomIds)
        : targetEntry.rooms.map((link) => link.room);

    return this.buildPlacementContext(
      db,
      weekId,
      {
        audience: overrides.audience ?? audienceOf(targetEntry),
        yearId: targetEntry.teaching.yearId,
        teachers,
        rooms,
        duration: overrides.durationMinutes ?? targetEntry.durationMinutes,
        isEvaluation: overrides.isEvaluation ?? targetEntry.isEvaluation,
      },
      timetableId,
    );
  }

  /** Description d'un cours pas encore créé, tirée du corps de la requête. */
  private async newEntryPlacementTarget(
    input: CreateTimetableEntry,
    audience: EntryAudience,
  ): Promise<PlacementTarget> {
    const teaching = await this.prisma.teaching.findUniqueOrThrow({
      where: { id: input.teachingId },
      select: { yearId: true },
    });

    return {
      audience,
      yearId: teaching.yearId,
      teachers: await this.findTeachers(input.teacherIds),
      rooms: await this.findRooms(input.roomIds),
      duration: input.durationMinutes,
      isEvaluation: input.isEvaluation,
    };
  }

  /**
   * Complète la description d'un cours avec les autres cours posés de la semaine et les
   * indisponibilités utiles. `excludedId` écarte le cours lui-même quand il est déjà enregistré.
   */
  private async buildPlacementContext(
    db: Prisma.TransactionClient,
    weekId: number,
    target: PlacementTarget,
    excludedId?: number,
  ): Promise<PlacementContext> {
    const { teachers, rooms, isEvaluation } = target;
    const teacherIds = teachers.map((teacher) => teacher.id);
    const roomIds = rooms.map((room) => room.id);

    // Récupérer tous les autres cours déjà posés sur la semaine
    const weekRows = await db.timetableEntry.findMany({
      where: {
        weekId,
        ...(excludedId !== undefined ? { id: { not: excludedId } } : {}),
        weekday: { not: null },
        startTime: { not: null },
      },
      include: {
        teachers: { select: { teacherId: true } },
        rooms: { select: { roomId: true } },
        subgroup: { select: { groupId: true } },
        slot: {
          select: {
            teachers: { select: { teacherId: true } },
            substituteTeacherId: true,
          },
        },
      },
    });

    const weekEntries = weekRows.flatMap((row) => {
      // Toujours renseignés grâce au filtre de la requête, mais Prisma ne le sait pas
      if (row.weekday === null || row.startTime === null) {
        return [];
      }
      const start = toMinutes(row.startTime);
      const rowTeacherIds =
        row.teachers.length > 0
          ? row.teachers.map((link) => link.teacherId)
          : [
              ...(row.slot?.teachers.map((link) => link.teacherId) ?? []),
              ...(row.slot?.substituteTeacherId ? [row.slot.substituteTeacherId] : []),
            ];
      return [
        {
          weekday: row.weekday,
          start,
          // Une évaluation occupe son créneau jusqu'à la fin du tiers temps, pas seulement la
          // durée des étudiants sans aménagement : les cours suivants ne peuvent pas
          // commencer avant.
          end: start + dureeReservee(row.durationMinutes, row.isEvaluation),
          audience: audienceOf(row),
          teacherIds: rowTeacherIds,
          roomIds: row.rooms.map((link) => link.roomId),
        },
      ];
    });

    // Indisponibilités des enseignants concernés
    const teacherAvailabilities =
      teacherIds.length > 0
        ? await db.teacherAvailability.findMany({
            where: { teacherId: { in: teacherIds }, OR: [{ weekId: null }, { weekId }] },
          })
        : [];

    // Indisponibilités des salles concernées
    const roomAvailabilities =
      roomIds.length > 0
        ? await db.roomAvailability.findMany({
            where: {
              roomId: { in: roomIds },
              yearId: target.yearId,
              OR: [{ weekId: null }, { weekId }],
            },
          })
        : [];

    // Semaine et jours fériés de l'année
    const week = this.prisma.week?.findUnique
      ? await this.prisma.week.findUnique({
          where: { id: weekId },
          select: { startDate: true, endDate: true },
        })
      : null;

    const holidays =
      week?.startDate && target.yearId && this.prisma.holiday?.findMany
        ? await this.prisma.holiday.findMany({
            where: {
              yearId: target.yearId,
              isActive: true,
              startDate: { lte: week.endDate ?? week.startDate },
              endDate: { gte: week.startDate },
            },
            select: { name: true, startDate: true, endDate: true, isActive: true },
          })
        : [];

    // Pause déjeuner de l'année (#232)
    const year = await this.prisma.year.findUniqueOrThrow({
      where: { id: target.yearId },
      select: { lunchStartTime: true, lunchEndTime: true, lunchMinutes: true },
    });

    return {
      audience: target.audience,
      teachers,
      rooms,
      duration: target.duration,
      lunch: { start: toMinutes(year.lunchStartTime), end: toMinutes(year.lunchEndTime) },
      lunchMinutes: year.lunchMinutes,
      isEvaluation,
      weekEntries,
      teacherAvailabilities,
      roomAvailabilities,
      weekStartDate: week?.startDate ?? null,
      holidays,
    };
  }

  /**
   * Nouveau public d'un cours : un groupe, un sous-groupe ou la promotion entière, à condition
   * qu'il appartienne à la promotion du cours.
   */
  private async resolveAudience(
    promotionId: number,
    groupId: number | null,
    subgroupId: number | null,
  ): Promise<{ groupId: number | null; subgroupId: number | null; audience: EntryAudience }> {
    if (subgroupId !== null) {
      const subgroup = await this.prisma.subgroup.findUnique({
        where: { id: subgroupId },
        select: { groupId: true, group: { select: { promotionId: true } } },
      });
      if (!subgroup) {
        throw new NotFoundException('Sous-groupe introuvable');
      }
      if (subgroup.group.promotionId !== promotionId) {
        throw new BadRequestException('Ce sous-groupe n’appartient pas à la promotion du cours.');
      }
      return {
        groupId: null,
        subgroupId,
        audience: { promotionId, groupId: subgroup.groupId, subgroupId, level: 'subgroup' },
      };
    }
    if (groupId !== null) {
      const group = await this.prisma.group.findUnique({
        where: { id: groupId },
        select: { promotionId: true },
      });
      if (!group) {
        throw new NotFoundException('Groupe introuvable');
      }
      if (group.promotionId !== promotionId) {
        throw new BadRequestException('Ce groupe n’appartient pas à la promotion du cours.');
      }
      return {
        groupId,
        subgroupId: null,
        audience: { promotionId, groupId, subgroupId: null, level: 'group' },
      };
    }
    return {
      groupId: null,
      subgroupId: null,
      audience: { promotionId, groupId: null, subgroupId: null, level: 'promotion' },
    };
  }

  /** Enseignants envoyés dans une modification, avec leur acronyme pour les messages. */
  private async findTeachers(ids: number[]): Promise<PlacementContext['teachers']> {
    const rows = await this.prisma.teacher.findMany({
      where: { id: { in: ids } },
      select: { id: true, user: { select: { acronym: true } } },
    });
    // findMany ignore un identifiant inconnu : sans ce contrôle, l'enregistrement échouerait plus loin
    if (rows.length !== new Set(ids).size) {
      throw new NotFoundException('Enseignant introuvable');
    }
    return rows.map((row) => ({ id: row.id, acronym: row.user.acronym }));
  }

  /** Salles envoyées dans une modification, avec leur nom pour les messages. */
  private async findRooms(ids: number[]): Promise<PlacementContext['rooms']> {
    const rows = await this.prisma.room.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    if (rows.length !== new Set(ids).size) {
      throw new NotFoundException('Salle introuvable');
    }
    return rows;
  }
}

/** Valeurs d'une modification pas encore enregistrée, à évaluer à la place de celles du cours. */
interface PlacementOverrides {
  durationMinutes?: number;
  teacherIds?: number[];
  roomIds?: number[];
  /** Nouveau public du cours, quand la modification en change. */
  audience?: EntryAudience;
  isEvaluation?: boolean;
}

interface EntryAudience {
  promotionId: number;
  groupId: number | null;
  subgroupId: number | null;
  level: 'promotion' | 'group' | 'subgroup';
}

/** Cours déjà posé, ses heures ramenées en minutes depuis minuit. */
interface PlacedEntry extends MinuteRange {
  weekday: Weekday;
  audience: EntryAudience;
  teacherIds: number[];
  roomIds: number[];
}

/** Tout ce qu'il faut pour juger un créneau, chargé une seule fois par requête. */
interface PlacementContext {
  audience: EntryAudience;
  teachers: Array<{ id: number; acronym: string }>;
  rooms: Array<{ id: number; name: string }>;
  duration: number;
  /** Fenêtre de la pause déjeuner de l'année, en minutes depuis minuit (#232). */
  lunch: MinuteRange;
  /** Durée libre d'affilée à garder dans cette fenêtre. */
  lunchMinutes: number;
  /** Une évaluation occupe le créneau jusqu'à la fin du tiers temps, pas seulement `duration`. */
  isEvaluation: boolean;
  weekEntries: PlacedEntry[];
  teacherAvailabilities: Array<
    AvailabilityRule & { teacherId: number; weekday: Weekday; nature: string }
  >;
  roomAvailabilities: Array<
    AvailabilityRule & { roomId: number; weekday: Weekday; nature: string }
  >;
  weekStartDate?: Date | null;
  holidays?: Array<{ name: string; startDate: Date; endDate: Date; isActive: boolean }>;
}

/** Cours à évaluer, enregistré ou pas encore créé. */
type PlacementTarget = Pick<
  PlacementContext,
  'audience' | 'teachers' | 'rooms' | 'duration' | 'isEvaluation'
> & {
  yearId: number;
};

/**
 * Le type d'un cours fixe son public, comme pour un créneau prévisionnel : un CM vise la promotion,
 * un TD un groupe, un TP un sous-groupe, une SAE n'importe lequel.
 */
function assertAudienceMatchesType(
  courseType: CourseType,
  groupId: number | null | undefined,
  subgroupId: number | null | undefined,
): void {
  const hasGroup = groupId != null;
  const hasSubgroup = subgroupId != null;

  if (courseType === 'CM' && (hasGroup || hasSubgroup)) {
    throw new BadRequestException(
      'On ne peut pas attribuer un cours CM à un groupe ou à un sous-groupe.',
    );
  }
  if (courseType === 'TD' && !hasGroup) {
    throw new BadRequestException(
      'On ne peut pas attribuer un cours TD à une promotion ou à un sous-groupe.',
    );
  }
  if (courseType === 'TP' && !hasSubgroup) {
    throw new BadRequestException(
      'On ne peut pas attribuer un cours TP à une promotion ou à un groupe.',
    );
  }
}

/** Un cours dure par tranches de 30 min. */
function assertDurationOnGrid(durationMinutes: number): void {
  if (durationMinutes % SLOT_MINUTES) {
    throw new BadRequestException(
      `La durée du cours n'est pas un multiple de ${SLOT_MINUTES} minutes.`,
    );
  }
}

/**
 * Refuse un créneau hors de la grille ou qui enfreint une règle, une phrase par règle dans `details`.
 * Quand il ne reste que des règles qu'on peut passer outre (`forceable`) et que le cours peut être
 * confirmé (`confirmable`), répond 409 pour demander confirmation, sauf si `force` est vrai.
 */
function assertPlacementAllowed(
  context: PlacementContext,
  weekday: Weekday,
  startTime: Date,
  options: { confirmable: boolean; force?: boolean },
): void {
  const startMinutes = toMinutes(startTime);
  // La grille avance par demi-heure : un autre horaire n'y figure pas
  if (startMinutes % SLOT_MINUTES) {
    throw new BadRequestException("L'heure de début doit tomber sur l'heure ou la demi-heure.");
  }
  const violations = findViolations(context, weekday, startMinutes);
  if (violations.length === 0) {
    return;
  }
  const details = violations.map((violation) => ({
    path: 'startTime',
    message: violation.message,
  }));
  if (!options.confirmable || violations.some((violation) => !violation.forceable)) {
    throw new BadRequestException({ message: 'Créneau refusé', details });
  }
  if (options.force !== true) {
    throw new ConflictException({ message: PLACEMENT_CONFIRMATION_MESSAGE, details });
  }
}

function audienceOf(entry: {
  promotionId: number;
  groupId: number | null;
  subgroupId: number | null;
  subgroup: { groupId: number } | null;
}): EntryAudience {
  return {
    promotionId: entry.promotionId,
    groupId: entry.groupId ?? entry.subgroup?.groupId ?? null,
    subgroupId: entry.subgroupId,
    level: entry.subgroupId !== null ? 'subgroup' : entry.groupId !== null ? 'group' : 'promotion',
  };
}

function hasAudienceConflict(a: EntryAudience, b: EntryAudience): boolean {
  if (a.promotionId !== b.promotionId) {
    return false;
  }
  if (a.level === 'promotion' || b.level === 'promotion') {
    return true;
  }
  if (a.groupId === b.groupId && a.groupId !== null) {
    if (a.level === 'group' || b.level === 'group') {
      return true;
    }
    return a.subgroupId === b.subgroupId;
  }
  return false;
}

/**
 * Une règle enfreinte par un placement. `forceable` : l'utilisateur peut passer outre après
 * confirmation ; les autres règles refusent le placement quoi qu'il arrive.
 */
interface Violation {
  message: string;
  forceable: boolean;
}

/**
 * Raisons pour lesquelles le cours ne peut pas commencer à `startMinutes` ce jour-là, une
 * par règle enfreinte. Une liste vide signifie que le créneau est libre.
 *
 * Seule l'indisponibilité d'un enseignant peut être forcée : le responsable a pu s'arranger avec
 * lui. Un chevauchement, une salle indisponible ou une pause déjeuner supprimée restent refusés.
 *
 * L'ordre des règles est fixe : la grille (`reasons`) n'explique un refus que par la première.
 */
function findViolations(
  context: PlacementContext,
  weekday: Weekday,
  startMinutes: number,
): Violation[] {
  // Une évaluation refuse un placement qui ne laisse pas la place pour le tiers temps.
  const target: MinuteRange = {
    start: startMinutes,
    end: startMinutes + dureeReservee(context.duration, context.isEvaluation),
  };
  const overlaps = (range: MinuteRange): boolean =>
    Math.max(target.start, range.start) < Math.min(target.end, range.end);

  const isSaturday = weekday === Weekday.SATURDAY;
  const dayEntries = context.weekEntries.filter((entry) => entry.weekday === weekday);
  const studentEntries = dayEntries.filter((entry) =>
    hasAudienceConflict(context.audience, entry.audience),
  );
  const teacherEntries = (teacherId: number) =>
    dayEntries.filter((entry) => entry.teacherIds.includes(teacherId));
  // Seules les plages strictes bloquent un placement ; les flexibles sont des souhaits (#300)
  const strictRules = <Rule extends { weekday: Weekday; nature: string }>(rules: Rule[]) =>
    rules.filter((rule) => rule.weekday === weekday && rule.nature === 'STRICT');
  const violations: Violation[] = [];
  const refuse = (message: string) => violations.push({ message, forceable: false });

  // 0. Jours fériés ou chômés
  if (context.weekStartDate && context.holidays && context.holidays.length > 0) {
    const weekdayOffsets: Record<Weekday, number> = {
      MONDAY: 0,
      TUESDAY: 1,
      WEDNESDAY: 2,
      THURSDAY: 3,
      FRIDAY: 4,
      SATURDAY: 5,
    };
    const offset = weekdayOffsets[weekday];
    if (offset !== undefined) {
      const dayDate = new Date(context.weekStartDate);
      dayDate.setUTCDate(dayDate.getUTCDate() + offset);
      const dayTime = dayDate.getTime();

      for (const holiday of context.holidays) {
        if (holiday.isActive) {
          const hStart = new Date(holiday.startDate).getTime();
          const hEnd = new Date(holiday.endDate).getTime();
          if (dayTime >= hStart && dayTime <= hEnd) {
            const dateStr = dayDate.toISOString().slice(0, 10);
            refuse(
              `Le ${dateStr} est un jour férié ou chômé (${holiday.name}). Aucun cours ne peut être placé ce jour-là.`,
            );
            break;
          }
        }
      }
    }
  }

  // 1. Horaires de l'établissement
  if (target.start < OPENING_MINUTES || target.end > closingMinutesOf(weekday)) {
    refuse(
      isSaturday
        ? `Le cours finirait après la fermeture de l’établissement le samedi (${SATURDAY_CLOSING_TIME}).`
        : 'Le cours finirait après la fermeture de l’établissement (19:30).',
    );
  }

  // 2. Pause déjeuner de l'année, du lundi au vendredi : les étudiants et chaque enseignant
  // gardent au moins `lunchMinutes` libres d'affilée dans la fenêtre (#232). Le samedi n'en a pas.
  if (!isSaturday) {
    const pause = `${formatDuration(context.lunchMinutes)} de pause déjeuner entre ${formatMinutes(context.lunch.start)} et ${formatMinutes(context.lunch.end)}`;
    if (!keepsLunchBreak([...studentEntries, target], context.lunch, context.lunchMinutes)) {
      refuse(`Les étudiants n’auraient plus ${pause}.`);
    }
    for (const teacher of context.teachers) {
      const busy = [...teacherEntries(teacher.id), target];
      if (!keepsLunchBreak(busy, context.lunch, context.lunchMinutes)) {
        refuse(`${teacher.acronym} n’aurait plus ${pause}.`);
      }
    }
  }

  // 3. Étudiants déjà en cours (pas de CM en même temps qu'un TD ou un TP, etc.)
  if (studentEntries.some(overlaps)) {
    refuse(
      'Les étudiants concernés (promotion, groupe ou sous-groupe) ont déjà cours à ce moment.',
    );
  }

  // 4. Enseignants déjà en cours
  for (const teacher of context.teachers) {
    if (teacherEntries(teacher.id).some(overlaps)) {
      refuse(`${teacher.acronym} a déjà un cours à ce moment.`);
    }
  }

  // 5. Salles déjà occupées
  for (const room of context.rooms) {
    if (dayEntries.some((entry) => entry.roomIds.includes(room.id) && overlaps(entry))) {
      refuse(`La salle ${room.name} est déjà occupée à ce moment.`);
    }
  }

  // 6. Indisponibilités des enseignants
  for (const teacher of context.teachers) {
    const rules = strictRules(context.teacherAvailabilities).filter(
      (rule) => rule.teacherId === teacher.id,
    );
    if (toUnavailableRanges(rules).some(overlaps)) {
      violations.push({
        message: `${teacher.acronym} est indisponible à ce moment.`,
        forceable: true,
      });
    }
  }

  // 7. Indisponibilités des salles
  for (const room of context.rooms) {
    const rules = strictRules(context.roomAvailabilities).filter((rule) => rule.roomId === room.id);
    if (toUnavailableRanges(rules).some(overlaps)) {
      refuse(`La salle ${room.name} est indisponible à ce moment.`);
    }
  }

  return violations;
}

/**
 * Vrai si les cours `busy` d'une journée laissent au moins `minutes` libres d'affilée dans la
 * fenêtre `window` (pause déjeuner, #232).
 */
function keepsLunchBreak(busy: MinuteRange[], window: MinuteRange, minutes: number): boolean {
  const inside = busy
    .map((range) => ({
      start: Math.max(range.start, window.start),
      end: Math.min(range.end, window.end),
    }))
    .filter((range) => range.start < range.end)
    .sort((a, b) => a.start - b.start);
  let freeFrom = window.start;
  for (const range of inside) {
    if (range.start - freeFrom >= minutes) {
      return true;
    }
    freeFrom = Math.max(freeFrom, range.end);
  }
  return window.end - freeFrom >= minutes;
}

/** « 1 h », « 1 h 30 », « 30 min ». */
function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest}`;
}

/** Fin de journée. Le dimanche, l'établissement « ferme dès l'ouverture » : aucun créneau. */
function closingMinutesOf(weekday: Weekday): number {
  if (!EVALUATED_WEEKDAYS.includes(weekday)) {
    return OPENING_MINUTES;
  }
  return weekday === Weekday.SATURDAY ? SATURDAY_CLOSING_MINUTES : WEEKDAY_CLOSING_MINUTES;
}

function toMinutes(value: Date): number {
  return value.getUTCHours() * 60 + value.getUTCMinutes();
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

const EVALUATED_WEEKDAYS: Weekday[] = [
  Weekday.MONDAY,
  Weekday.TUESDAY,
  Weekday.WEDNESDAY,
  Weekday.THURSDAY,
  Weekday.FRIDAY,
  Weekday.SATURDAY,
];
