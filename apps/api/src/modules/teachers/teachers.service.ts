import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  findAvailabilityConflict,
  type Availability,
  type CreateTeacher,
  type Teacher,
  type TeacherStatus,
  type UpdateTeacher,
  type TeacherTeachingAssignment,
  type TeacherTeachingItem,
  type createAvailabilitySchema,
  type updateAvailabilitySeriesSchema,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { fromTimeOfDay, toAvailability, toHourVolume } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';

const WITH_USER = {
  user: { select: { acronym: true, firstName: true, lastName: true } },
} as const;

type TeacherRow = {
  id: number;
  yearId: number;
  userId: number;
  status: TeacherStatus | null;
  user: { acronym: string; firstName: string; lastName: string };
};

const toTeacher = (t: TeacherRow): Teacher => ({
  id: t.id,
  yearId: t.yearId,
  userId: t.userId,
  acronym: t.user.acronym,
  firstName: t.user.firstName,
  lastName: t.user.lastName,
  status: t.status,
});

/** Enseignants d'une année. Leur nom et leur trigramme viennent de leur compte utilisateur. */
@Injectable()
export class TeachersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(yearId: number): Promise<Teacher[]> {
    await this.prisma.year.findUniqueOrThrow({
      where: { id: yearId },
      select: { id: true },
    });

    const rows = await this.prisma.teacher.findMany({
      where: { yearId },
      include: WITH_USER,
      orderBy: { user: { acronym: 'asc' } },
    });

    return rows.map(toTeacher);
  }

  async get(id: number): Promise<Teacher> {
    return toTeacher(
      await this.prisma.teacher.findUniqueOrThrow({
        where: { id },
        include: WITH_USER,
      }),
    );
  }

  async byUser(yearId: number, userId: number): Promise<Teacher> {
    await this.prisma.year.findUniqueOrThrow({
      where: { id: yearId },
      select: { id: true },
    });

    const row = await this.prisma.teacher.findUnique({
      where: { userId_yearId: { userId, yearId } },
      include: WITH_USER,
    });

    if (!row) {
      throw new NotFoundException("Cet utilisateur n'enseigne pas sur cette année.");
    }

    return toTeacher(row);
  }

  async getActiveWeekIds(yearId: number, teacherId: number): Promise<number[]> {
    const directEntries = await this.prisma.timetableEntry.findMany({
      where: {
        week: { yearId },
        startTime: { not: null },
        teachers: { some: { teacherId } },
      },
      select: { weekId: true },
      distinct: ['weekId'],
    });

    const slotEntries = await this.prisma.timetableEntry.findMany({
      where: {
        week: { yearId },
        startTime: { not: null },
        teachers: { none: {} },
        slot: {
          OR: [{ teachers: { some: { teacherId } } }, { substituteTeacherId: teacherId }],
        },
      },
      select: { weekId: true },
      distinct: ['weekId'],
    });

    const ids = [
      ...new Set([...directEntries.map((e) => e.weekId), ...slotEntries.map((e) => e.weekId)]),
    ];
    return ids.sort((a, b) => a - b);
  }

  async create(yearId: number, input: CreateTeacher): Promise<Teacher> {
    await this.prisma.year.findUniqueOrThrow({
      where: { id: yearId },
      select: { id: true },
    });

    await this.prisma.user.findUniqueOrThrow({
      where: { id: input.userId },
      select: { id: true },
    });

    return toTeacher(
      await this.prisma.teacher.upsert({
        where: {
          userId_yearId: {
            userId: input.userId,
            yearId,
          },
        },
        create: {
          yearId,
          userId: input.userId,
          status: input.status,
        },
        update: {
          status: input.status,
        },
        include: WITH_USER,
      }),
    );
  }

  async update(id: number, input: UpdateTeacher): Promise<Teacher> {
    return toTeacher(
      await this.prisma.teacher.update({
        where: { id },
        data: {
          status: input.status,
        },
        include: WITH_USER,
      }),
    );
  }

  async remove(id: number): Promise<void> {
    await this.prisma.teacher.delete({ where: { id } });
  }

  /** Enseignements affectés à un enseignant avec le type de cours et les heures prévues. */
  async teachings(teacherId: number): Promise<TeacherTeachingAssignment[]> {
    await this.prisma.teacher.findUniqueOrThrow({
      where: { id: teacherId },
      select: { id: true },
    });

    const rows = await this.prisma.teacherTeaching.findMany({
      where: { teacherId },
      include: {
        teaching: true,
      },
      orderBy: [{ courseType: 'asc' }, { teaching: { apogeeCode: 'asc' } }],
    });

    return rows.map((r) => ({
      teacherId: r.teacherId,
      teachingId: r.teachingId,
      courseType: r.courseType,
      hours: r.hours !== null ? Number(r.hours) : null,
      teaching: {
        id: r.teaching.id,
        apogeeCode: r.teaching.apogeeCode,
        title: r.teaching.title,
        cm: toHourVolume(r.teaching.cmHoursInitial, r.teaching.cmHoursContinued),
        td: toHourVolume(r.teaching.tdHoursInitial, r.teaching.tdHoursContinued),
        tp: toHourVolume(r.teaching.tpHoursInitial, r.teaching.tpHoursContinued),
      },
    }));
  }

  /** Remplace la liste des enseignements affectés à un enseignant. */
  async setTeachings(
    teacherId: number,
    assignments: TeacherTeachingItem[],
  ): Promise<TeacherTeachingAssignment[]> {
    const teacher = await this.prisma.teacher.findUniqueOrThrow({
      where: { id: teacherId },
      select: { id: true, yearId: true },
    });

    if (assignments.length > 0) {
      const teachingIds = [...new Set(assignments.map((a) => a.teachingId))];

      const teachings = await this.prisma.teaching.findMany({
        where: { id: { in: teachingIds } },
        select: { id: true, yearId: true },
      });

      if (teachings.length !== teachingIds.length) {
        throw new NotFoundException('Un ou plusieurs enseignements sont introuvables.');
      }

      const alien = teachings.find((t) => t.yearId !== teacher.yearId);

      if (alien) {
        throw new BadRequestException(
          "L'enseignement n'appartient pas à la même année que l'enseignant.",
        );
      }
    }

    await this.prisma.$transaction([
      this.prisma.teacherTeaching.deleteMany({
        where: { teacherId },
      }),
      this.prisma.teacherTeaching.createMany({
        data: assignments.map((a) => ({
          teacherId,
          teachingId: a.teachingId,
          courseType: a.courseType,
          hours: a.hours !== null ? a.hours : null,
        })),
        skipDuplicates: true,
      }),
    ]);

    return this.teachings(teacherId);
  }

  async availabilities(teacherId: number): Promise<Availability[]> {
    await this.prisma.teacher.findUniqueOrThrow({
      where: { id: teacherId },
      select: { id: true },
    });

    const rows = await this.prisma.teacherAvailability.findMany({
      where: { teacherId },
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
    });

    return rows.map(toAvailability);
  }

  async addAvailability(
    teacherId: number,
    input: z.output<typeof createAvailabilitySchema>,
  ): Promise<Availability[]> {
    const teacher = await this.prisma.teacher.findUniqueOrThrow({
      where: { id: teacherId },
      select: { id: true, yearId: true },
    });

    const isRecurring = input.weekId === null || input.recurrent;
    const seriesId = isRecurring ? (input.seriesId ?? randomUUID()) : null;

    const weekIds =
      isRecurring && input.weekId === null
        ? (
            await this.prisma.week.findMany({
              where: { yearId: teacher.yearId },
              select: { id: true },
              orderBy: { number: 'asc' },
            })
          ).map((week) => week.id)
        : [input.weekId as number];

    const existing = await this.prisma.teacherAvailability.findMany({
      where: { teacherId },
    });
    const existingAvailabilities = existing.map(toAvailability);
    for (const weekId of weekIds) {
      const conflict = findAvailabilityConflict(
        {
          weekId,
          recurrent: isRecurring,
          kind: input.kind,
          weekday: input.weekday,
          startTime: input.startTime,
          endTime: input.endTime,
        },
        existingAvailabilities,
      );
      if (conflict) {
        throw new ConflictException(conflict.reason);
      }
    }

    await this.prisma.teacherAvailability.createMany({
      data: weekIds.map((weekId) => ({
        teacherId,
        weekId,
        recurrent: isRecurring,
        seriesId,
        kind: input.kind,
        nature: input.nature ?? 'STRICT',
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
      })),
    });

    const rows = await this.prisma.teacherAvailability.findMany({
      where: {
        teacherId,
        weekId: { in: weekIds },
        kind: input.kind,
        nature: input.nature ?? 'STRICT',
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
        ...(seriesId ? { seriesId } : {}),
      },
      orderBy: { weekId: 'asc' },
    });

    return rows.map(toAvailability);
  }

  async removeAvailability(id: number): Promise<void> {
    await this.prisma.teacherAvailability.delete({
      where: { id },
    });
  }

  /**
   * Modifie la ligne d'une seule semaine (exception ponctuelle sur une règle récurrente ou
   * modification d'une règle isolée). La ligne est détachée de sa série récurrente.
   */
  async updateAvailability(
    id: number,
    input: z.output<typeof updateAvailabilitySeriesSchema>,
  ): Promise<Availability> {
    const current = await this.prisma.teacherAvailability.findUniqueOrThrow({
      where: { id },
    });
    const others = (
      await this.prisma.teacherAvailability.findMany({
        where: { teacherId: current.teacherId, id: { not: id } },
      })
    ).map(toAvailability);

    const conflict = findAvailabilityConflict(
      {
        weekId: current.weekId,
        recurrent: false,
        kind: input.kind,
        weekday: input.weekday,
        startTime: input.startTime,
        endTime: input.endTime,
      },
      others,
    );
    if (conflict) {
      throw new ConflictException(conflict.reason);
    }

    const updated = await this.prisma.teacherAvailability.update({
      where: { id },
      data: {
        recurrent: false,
        seriesId: null,
        kind: input.kind,
        ...(input.nature ? { nature: input.nature } : {}),
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
      },
    });
    return toAvailability(updated);
  }

  async removeSeries(seriesId: string): Promise<void> {
    await this.prisma.teacherAvailability.deleteMany({
      where: { seriesId },
    });
  }

  async updateSeries(
    seriesId: string,
    input: z.output<typeof updateAvailabilitySeriesSchema>,
  ): Promise<Availability[]> {
    // La nouvelle plage ne doit croiser aucune règle des autres séries (ni des règles isolées).
    const seriesRows = await this.prisma.teacherAvailability.findMany({ where: { seriesId } });
    const first = seriesRows[0];
    if (first) {
      const others = (
        await this.prisma.teacherAvailability.findMany({ where: { teacherId: first.teacherId } })
      )
        .filter((row) => row.seriesId !== seriesId)
        .map(toAvailability);
      for (const row of seriesRows) {
        const conflict = findAvailabilityConflict(
          {
            weekId: row.weekId,
            recurrent: true,
            kind: input.kind,
            weekday: input.weekday,
            startTime: input.startTime,
            endTime: input.endTime,
          },
          others,
        );
        if (conflict) {
          throw new ConflictException(conflict.reason);
        }
      }
    }

    await this.prisma.teacherAvailability.updateMany({
      where: { seriesId },
      data: {
        kind: input.kind,
        ...(input.nature ? { nature: input.nature } : {}),
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
      },
    });
    const rows = await this.prisma.teacherAvailability.findMany({
      where: { seriesId },
      orderBy: { weekId: 'asc' },
    });
    return rows.map(toAvailability);
  }
}
