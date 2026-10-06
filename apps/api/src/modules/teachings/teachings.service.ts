import { Injectable } from '@nestjs/common';
import type {
  createTeachingSchema,
  SetTeachingRooms,
  Teacher,
  Teaching,
  TeachingRoom,
  updateTeachingSchema,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { toHourVolume } from '../../common/mappers';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type TeachingRow = Prisma.TeachingGetPayload<object>;

const toTeaching = (t: TeachingRow): Teaching => ({
  id: t.id,
  yearId: t.yearId,
  periodId: t.periodId,
  apogeeCode: t.apogeeCode,
  title: t.title,
  cm: toHourVolume(t.cmHoursInitial, t.cmHoursContinued),
  td: toHourVolume(t.tdHoursInitial, t.tdHoursContinued),
  tp: toHourVolume(t.tpHoursInitial, t.tpHoursContinued),
});

type HourFields = Pick<
  Prisma.TeachingUncheckedUpdateInput,
  | 'cmHoursInitial'
  | 'cmHoursContinued'
  | 'tdHoursInitial'
  | 'tdHoursContinued'
  | 'tpHoursInitial'
  | 'tpHoursContinued'
>;

/** Volumes { initial, continued } -> colonnes de la base, seulement pour les types envoyés. */
function hourColumns(input: z.output<typeof updateTeachingSchema>): HourFields {
  const columns: HourFields = {};
  if (input.cm) {
    columns.cmHoursInitial = input.cm.initial;
    columns.cmHoursContinued = input.cm.continued;
  }
  if (input.td) {
    columns.tdHoursInitial = input.td.initial;
    columns.tdHoursContinued = input.td.continued;
  }
  if (input.tp) {
    columns.tpHoursInitial = input.tp.initial;
    columns.tpHoursContinued = input.tp.continued;
  }
  return columns;
}

@Injectable()
export class TeachingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(yearId: number): Promise<Teaching[]> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const rows = await this.prisma.teaching.findMany({
      where: { yearId },
      orderBy: { apogeeCode: 'asc' },
    });
    return rows.map(toTeaching);
  }

  async get(id: number): Promise<Teaching> {
    return toTeaching(await this.prisma.teaching.findUniqueOrThrow({ where: { id } }));
  }

  async create(yearId: number, input: z.output<typeof createTeachingSchema>): Promise<Teaching> {
    const row = await this.prisma.teaching.create({
      data: {
        yearId,
        periodId: input.periodId,
        apogeeCode: input.apogeeCode,
        title: input.title,
        cmHoursInitial: input.cm.initial,
        cmHoursContinued: input.cm.continued,
        tdHoursInitial: input.td.initial,
        tdHoursContinued: input.td.continued,
        tpHoursInitial: input.tp.initial,
        tpHoursContinued: input.tp.continued,
      },
    });
    return toTeaching(row);
  }

  async update(id: number, input: z.output<typeof updateTeachingSchema>): Promise<Teaching> {
    const row = await this.prisma.teaching.update({
      where: { id },
      data: {
        periodId: input.periodId,
        apogeeCode: input.apogeeCode,
        title: input.title,
        ...hourColumns(input),
      },
    });
    return toTeaching(row);
  }

  async remove(id: number): Promise<void> {
    await this.prisma.teaching.delete({ where: { id } });
  }

  async rooms(teachingId: number): Promise<TeachingRoom[]> {
    await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: { id: true },
    });
    return this.prisma.teachingRoom.findMany({
      where: { teachingId },
      select: { roomId: true, courseType: true },
      orderBy: [{ courseType: 'asc' }, { roomId: 'asc' }],
    });
  }

  /** Remplace la liste des salles possibles d'un enseignement. */
  async setRooms(teachingId: number, rooms: SetTeachingRooms): Promise<TeachingRoom[]> {
    await this.prisma.$transaction([
      this.prisma.teachingRoom.deleteMany({ where: { teachingId } }),
      this.prisma.teachingRoom.createMany({
        data: rooms.map((r) => ({ teachingId, ...r })),
        skipDuplicates: true,
      }),
    ]);
    return this.rooms(teachingId);
  }

  async teachers(teachingId: number): Promise<Teacher[]> {
    await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: { id: true },
    });
    const links = await this.prisma.teacherTeaching.findMany({
      where: { teachingId },
      include: {
        teacher: {
          include: { user: { select: { acronym: true, firstName: true, lastName: true } } },
        },
      },
    });
    return links.map(({ teacher: t }) => ({
      id: t.id,
      yearId: t.yearId,
      userId: t.userId,
      status: t.status as Teacher['status'],
      acronym: t.user.acronym,
      firstName: t.user.firstName,
      lastName: t.user.lastName,
    }));
  }

  /** Remplace la liste des enseignants rattachés à un enseignement. */
  async setTeachers(teachingId: number, teacherIds: number[]): Promise<Teacher[]> {
    await this.prisma.$transaction([
      this.prisma.teacherTeaching.deleteMany({ where: { teachingId } }),
      this.prisma.teacherTeaching.createMany({
        data: teacherIds.map((teacherId) => ({ teachingId, teacherId })),
        skipDuplicates: true,
      }),
    ]);
    return this.teachers(teachingId);
  }
}
