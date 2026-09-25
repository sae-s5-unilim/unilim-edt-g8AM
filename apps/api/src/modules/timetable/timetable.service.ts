import { Injectable } from '@nestjs/common';
import type {
  CreateTimetableEntry,
  ListTimetableEntriesQuery,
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
}
