import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  SetTeachingRooms,
  SetTeachingTeachers,
  TeacherTeachingAssignment,
  TeachingRoom,
  TeachingTeacherItem,
} from '@unilim-edt/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assignmentFromLink,
  assignmentsFromSlots,
  byCourseTypeThenName,
  byTeachingThenName,
  defaultAssignments,
  SLOT_TEACHER_SELECT,
  TEACHER_LINK_INCLUDE,
} from './teacher-assignments';

/**
 * Rattachements d'un enseignement, par type de cours : ses salles possibles et ses enseignants.
 * Les enseignants viennent du prévisionnel quand il en désigne ; sinon des rattachements déclarés.
 */
@Injectable()
export class TeachingLinksService {
  constructor(private readonly prisma: PrismaService) {}

  async rooms(teachingId: number): Promise<TeachingRoom[]> {
    await this.assertTeachingExists(teachingId);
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

  async teachers(teachingId: number): Promise<TeacherTeachingAssignment[]> {
    await this.assertTeachingExists(teachingId);

    const slotTeachers = await this.prisma.slotTeacher.findMany({
      where: { slot: { teachingId } },
      select: SLOT_TEACHER_SELECT,
    });
    if (slotTeachers.length > 0) {
      return assignmentsFromSlots(slotTeachers).sort(byCourseTypeThenName);
    }

    const links = await this.prisma.teacherTeaching.findMany({
      where: { teachingId },
      include: TEACHER_LINK_INCLUDE,
      orderBy: [{ courseType: 'asc' }, { teacher: { user: { acronym: 'asc' } } }],
    });
    return links.map(assignmentFromLink);
  }

  /** Tous les rattachements enseignants-enseignements d'une année extraits du prévisionnel. */
  async allYearAssignments(yearId: number): Promise<TeacherTeachingAssignment[]> {
    const slotTeachers = await this.prisma.slotTeacher.findMany({
      where: { slot: { teaching: { yearId } } },
      select: SLOT_TEACHER_SELECT,
    });
    if (slotTeachers.length > 0) {
      return assignmentsFromSlots(slotTeachers).sort(byTeachingThenName);
    }

    const links = await this.prisma.teacherTeaching.findMany({
      where: { teaching: { yearId } },
      include: TEACHER_LINK_INCLUDE,
      orderBy: [{ teachingId: 'asc' }, { teacher: { user: { lastName: 'asc' } } }],
    });
    return links.map(assignmentFromLink);
  }

  /** Remplace la liste des enseignants rattachés à un enseignement. */
  async setTeachers(
    teachingId: number,
    input: SetTeachingTeachers,
  ): Promise<TeacherTeachingAssignment[]> {
    const teaching = await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: { id: true, yearId: true },
    });

    const items: TeachingTeacherItem[] =
      input.assignments ?? defaultAssignments(input.teacherIds ?? []);
    await this.assertTeachersOfYear(
      items.map((item) => item.teacherId),
      teaching.yearId,
    );

    await this.prisma.$transaction([
      this.prisma.teacherTeaching.deleteMany({ where: { teachingId } }),
      this.prisma.teacherTeaching.createMany({
        data: items.map((i) => ({
          teachingId,
          teacherId: i.teacherId,
          courseType: i.courseType,
          hours: i.hours !== null ? i.hours : null,
        })),
        skipDuplicates: true,
      }),
    ]);
    return this.teachers(teachingId);
  }

  private async assertTeachingExists(teachingId: number): Promise<void> {
    await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: { id: true },
    });
  }

  /** Les enseignants doivent exister et être de l'année de l'enseignement. */
  private async assertTeachersOfYear(ids: number[], yearId: number): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const teacherIds = [...new Set(ids)];
    const teachers = await this.prisma.teacher.findMany({
      where: { id: { in: teacherIds } },
      select: { id: true, yearId: true },
    });
    if (teachers.length !== teacherIds.length) {
      throw new NotFoundException('Un ou plusieurs enseignants sont introuvables.');
    }
    if (teachers.some((teacher) => teacher.yearId !== yearId)) {
      throw new BadRequestException(
        "L'enseignant n'appartient pas à la même année que l'enseignement.",
      );
    }
  }
}
