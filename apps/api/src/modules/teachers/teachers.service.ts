import { Injectable } from '@nestjs/common';
import type {
  Availability,
  CreateTeacher,
  UpdateTeacher,
  createAvailabilitySchema,
  Teacher,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { fromTimeOfDay, toAvailability } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';

const WITH_USER = {
  user: { select: { acronym: true, firstName: true, lastName: true } },
} as const;

type TeacherRow = {
  id: number;
  yearId: number;
  userId: number;
  status: any; // Using any or matching the Prisma enum
  user: { acronym: string; firstName: string; lastName: string };
};

const toTeacher = (t: TeacherRow): Teacher => ({
  id: t.id,
  yearId: t.yearId,
  userId: t.userId,
  acronym: t.user.acronym,
  firstName: t.user.firstName,
  lastName: t.user.lastName,
  status: t.status as Teacher['status'],
});

/** Enseignants d'une année. Leur nom et leur trigramme viennent de leur compte utilisateur. */
@Injectable()
export class TeachersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(yearId: number): Promise<Teacher[]> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const rows = await this.prisma.teacher.findMany({
      where: { yearId },
      include: WITH_USER,
      orderBy: { user: { acronym: 'asc' } },
    });
    return rows.map(toTeacher);
  }

  async get(id: number): Promise<Teacher> {
    return toTeacher(
      await this.prisma.teacher.findUniqueOrThrow({ where: { id }, include: WITH_USER }),
    );
  }

  async create(yearId: number, input: CreateTeacher): Promise<Teacher> {
    return toTeacher(
      await this.prisma.teacher.create({
        data: { 
          yearId, 
          userId: input.userId,
          status: input.status as any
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
          status: input.status !== undefined ? (input.status as any) : undefined,
        },
        include: WITH_USER,
      }),
    );
  }

  async remove(id: number): Promise<void> {
    await this.prisma.teacher.delete({ where: { id } });
  }

  async availabilities(teacherId: number): Promise<Availability[]> {
    await this.prisma.teacher.findUniqueOrThrow({ where: { id: teacherId }, select: { id: true } });
    const rows = await this.prisma.teacherAvailability.findMany({
      where: { teacherId },
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
    });
    return rows.map(toAvailability);
  }

  async addAvailability(
    teacherId: number,
    input: z.output<typeof createAvailabilitySchema>,
  ): Promise<Availability> {
    const row = await this.prisma.teacherAvailability.create({
      data: {
        teacherId,
        weekId: input.weekId,
        kind: input.kind,
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
      },
    });
    return toAvailability(row);
  }

  async removeAvailability(id: number): Promise<void> {
    await this.prisma.teacherAvailability.delete({ where: { id } });
  }
}
