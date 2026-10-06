import { Injectable } from '@nestjs/common';
import { weekdaySchema } from '@unilim-edt/shared';
import type {
  CreateTimetableEntry,
  ListTimetableEntriesQuery,
  PlacementOptions,
  PlacementOptionsQuery,
  TimetableEntry,
  UpdateTimetableEntry,
} from '@unilim-edt/shared';
import { fromTimeOfDay, toTimeOfDay } from '../../common/mappers';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const ENTRY_INCLUDE = {
  teaching: { select: { id: true, title: true, apogeeCode: true } },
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
} satisfies Prisma.TimetableEntryInclude;

type EntryRow = Prisma.TimetableEntryGetPayload<{ include: typeof ENTRY_INCLUDE }>;

function toEntry(row: EntryRow): TimetableEntry {
  return {
    id: row.id,
    weekId: row.weekId,
    slotId: row.slotId,
    teachingId: row.teachingId,
    teaching: row.teaching,
    courseType: row.courseType,
    promotionId: row.promotionId,
    groupId: row.groupId,
    subgroupId: row.subgroupId,
    group: row.group,
    subgroup: row.subgroup,
    weekday: row.weekday,
    startTime: row.startTime === null ? null : toTimeOfDay(row.startTime),
    durationMinutes: row.durationMinutes,
    isNeutralized: row.isNeutralized,
    isEvaluation: row.isEvaluation,
    isReplaced: row.isReplaced,
    rooms: row.rooms.map((link) => link.room),
    teachers: row.teachers.map((link) => ({
      id: link.teacher.id,
      acronym: link.teacher.user.acronym,
      firstName: link.teacher.user.firstName,
      lastName: link.teacher.user.lastName,
    })),
  };
}

// Amplitude d'ouverture reprise de l'ancienne application : 8 h, fermeture à 19 h 30 du lundi au
// vendredi et à midi le samedi. Les créneaux se posent de demi-heure en demi-heure.
const OPENING = 8 * 60;
const WEEKDAY_CLOSING = 19 * 60 + 30;
const SATURDAY_CLOSING = 12 * 60;
const STEP_MINUTES = 30;

/** Ce qu'il faut d'un cours posé pour savoir s'il en gêne un autre. */
const PLACEMENT_INCLUDE = {
  rooms: { select: { roomId: true } },
  teachers: { select: { teacherId: true } },
} satisfies Prisma.TimetableEntryInclude;

/** Public d'un cours, ramené à la même forme pour tous : promotion, groupe, sous-groupe. */
interface Audience {
  promotionId: number;
  groupId: number | null;
  subgroupId: number | null;
}

function toAudience(
  row: { promotionId: number; groupId: number | null; subgroupId: number | null },
  parentGroups: Map<number, number>,
): Audience {
  return {
    promotionId: row.promotionId,
    groupId:
      row.groupId ?? (row.subgroupId === null ? null : (parentGroups.get(row.subgroupId) ?? null)),
    subgroupId: row.subgroupId,
  };
}

/**
 * Les deux publics se gênent-ils ? Un cours de promotion occupe tous ses groupes, un cours de
 * groupe occupe ses sous-groupes, et deux sous-groupes différents ne se gênent pas.
 */
function audiencesClash(a: Audience, b: Audience): boolean {
  if (a.promotionId !== b.promotionId) {
    return false;
  }
  if (a.groupId === null || b.groupId === null) {
    return true;
  }
  if (a.groupId !== b.groupId) {
    return false;
  }
  if (a.subgroupId === null || b.subgroupId === null) {
    return true;
  }
  return a.subgroupId === b.subgroupId;
}

/** Heure stockée en `time` : Prisma la rend au 1er janvier 1970 en UTC, d'où les `getUTC…`. */
const toMinutes = (value: Date | null): number =>
  value === null ? 0 : value.getUTCHours() * 60 + value.getUTCMinutes();

const toTimeLabel = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

@Injectable()
export class TimetableService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Cours placés d'une semaine pour un public donné.
   *
   * Un groupe voit ses propres cours et ceux de sa promotion ; un sous-groupe voit les siens,
   * ceux de son groupe et ceux de sa promotion. C'est ce que l'ancienne application faisait,
   * et c'est ce qu'attend la grille : un étudiant de sous-groupe suit bien les CM de sa
   * promotion et les TD de son groupe.
   */
  async list(query: ListTimetableEntriesQuery): Promise<TimetableEntry[]> {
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

    const row = await this.prisma.timetableEntry.create({
      data: {
        weekId,
        promotionId: input.promotionId,
        groupId: input.groupId ?? null,
        subgroupId: input.subgroupId ?? null,
        teachingId: input.teachingId,
        courseType: input.courseType,
        durationMinutes: input.durationMinutes,
        weekday: input.weekday ?? null,
        startTime: input.startTime == null ? null : fromTimeOfDay(input.startTime),
        isNeutralized: input.isNeutralized,
        isEvaluation: input.isEvaluation,
        isReplaced: input.isReplaced,
        rooms: { create: input.roomIds.map((roomId) => ({ roomId })) },
        teachers: { create: input.teacherIds.map((teacherId) => ({ teacherId })) },
      },
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  /** Déplace ou retouche un cours. Salles et enseignants envoyés remplacent les précédents. */
  async update(id: number, input: UpdateTimetableEntry): Promise<TimetableEntry> {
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
    if (input.isReplaced !== undefined) {
      data.isReplaced = input.isReplaced;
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

    const row = await this.prisma.timetableEntry.update({
      where: { id },
      data,
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  async remove(id: number): Promise<void> {
    await this.prisma.timetableEntry.delete({ where: { id } });
  }

  /**
   * Où un cours peut être déplacé dans sa semaine (#58).
   *
   * La grille interroge cette route dès qu'on attrape un cours, et peint en vert les demi-heures
   * renvoyées à `true`. Un créneau est vert quand le cours y tiendrait sans qu'un de ses
   * enseignants, une de ses salles ou son public soit déjà pris ailleurs.
   *
   * C'est une aide à la saisie, pas une interdiction : la base accepte volontairement deux cours
   * au même moment, et rien n'empêche de déposer sur une zone qui n'est pas verte.
   */
  async placementOptions(weekId: number, query: PlacementOptionsQuery): Promise<PlacementOptions> {
    const moved = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id: query.timetableId },
      include: PLACEMENT_INCLUDE,
    });

    // Tous les cours posés de la semaine en une seule requête : la comparaison se fait ensuite en
    // mémoire. L'ancienne application interrogeait la base pour chaque enseignant, chaque salle et
    // chaque demi-heure, soit plus d'un millier de requêtes par déplacement.
    const others = await this.prisma.timetableEntry.findMany({
      where: { weekId, id: { not: moved.id }, startTime: { not: null } },
      include: PLACEMENT_INCLUDE,
    });

    const parentGroups = await this.parentGroups([moved, ...others]);
    const movedAudience = toAudience(moved, parentGroups);
    const placed = others.map((row) => ({
      weekday: row.weekday,
      start: toMinutes(row.startTime),
      end: toMinutes(row.startTime) + row.durationMinutes,
      teacherIds: new Set(row.teachers.map((link) => link.teacherId)),
      roomIds: new Set(row.rooms.map((link) => link.roomId)),
      audience: toAudience(row, parentGroups),
    }));

    const movedTeacherIds = moved.teachers.map((link) => link.teacherId);
    const movedRoomIds = moved.rooms.map((link) => link.roomId);

    const availability: Record<number, Record<string, boolean>> = {};
    weekdaySchema.options.forEach((weekday, dayIndex) => {
      const closing = weekday === 'SATURDAY' ? SATURDAY_CLOSING : WEEKDAY_CLOSING;
      const slots: Record<string, boolean> = {};

      for (let start = OPENING; start + moved.durationMinutes <= closing; start += STEP_MINUTES) {
        const end = start + moved.durationMinutes;
        slots[toTimeLabel(start)] = !placed.some(
          (other) =>
            other.weekday === weekday &&
            // Deux cours se chevauchent si chacun commence avant que l'autre finisse. Un cours qui
            // commence pile à la fin d'un autre ne le gêne pas.
            start < other.end &&
            other.start < end &&
            (movedTeacherIds.some((id) => other.teacherIds.has(id)) ||
              movedRoomIds.some((id) => other.roomIds.has(id)) ||
              audiencesClash(movedAudience, other.audience)),
        );
      }

      availability[dayIndex] = slots;
    });

    return { availability, durationMinutes: moved.durationMinutes };
  }

  /**
   * Groupe parent de chaque sous-groupe rencontré. Un cours vise un groupe **ou** un sous-groupe,
   * jamais les deux : pour comparer les publics, il faut remonter au groupe du sous-groupe.
   */
  private async parentGroups(rows: { subgroupId: number | null }[]): Promise<Map<number, number>> {
    const ids = [...new Set(rows.map((row) => row.subgroupId).filter((id) => id !== null))];
    if (ids.length === 0) {
      return new Map();
    }
    const subgroups = await this.prisma.subgroup.findMany({
      where: { id: { in: ids } },
      select: { id: true, groupId: true },
    });
    return new Map(subgroups.map((subgroup) => [subgroup.id, subgroup.groupId]));
  }
}
