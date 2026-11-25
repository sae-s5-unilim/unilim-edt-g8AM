import type { TeacherTeachingAssignment } from '@unilim-edt/shared';
import { describe, expect, it } from 'vitest';
import { Prisma } from '../../generated/prisma/client';
import {
  assignmentFromLink,
  assignmentsFromSlots,
  byCourseTypeThenName,
  byTeachingThenName,
  defaultAssignments,
} from './teacher-assignments';

const teacher = (id: number, lastName: string) => ({
  id,
  yearId: 3,
  userId: id + 100,
  user: { acronym: `T${id}`, firstName: 'Prénom', lastName },
});

const slotTeacher = (teacherId: number, teachingId: number, courseType: 'CM' | 'TD' | 'TP') => ({
  teacherId,
  slot: { teachingId, courseType },
  teacher: teacher(teacherId, `Nom ${teacherId}`),
});

const assignment = (
  teachingId: number,
  courseType: 'CM' | 'TD' | 'TP',
  lastName: string,
): TeacherTeachingAssignment => ({
  teacherId: 1,
  teachingId,
  courseType,
  hours: null,
  teacher: { id: 1, userId: 1, acronym: 'X', firstName: 'X', lastName },
});

describe('assignmentsFromSlots', () => {
  it('garde un rattachement par enseignant, enseignement et type, sans heures', () => {
    const assignments = assignmentsFromSlots([
      slotTeacher(7, 1, 'CM'),
      slotTeacher(7, 1, 'CM'),
      slotTeacher(7, 1, 'TD'),
      slotTeacher(8, 1, 'CM'),
    ]);
    expect(assignments.map((a) => [a.teacherId, a.courseType])).toEqual([
      [7, 'CM'],
      [7, 'TD'],
      [8, 'CM'],
    ]);
    expect(assignments[0]).toEqual({
      teacherId: 7,
      teachingId: 1,
      courseType: 'CM',
      hours: null,
      teacher: { id: 7, userId: 107, acronym: 'T7', firstName: 'Prénom', lastName: 'Nom 7' },
    });
  });
});

describe('assignmentFromLink', () => {
  it('rend les heures en nombre et l’année de l’enseignant', () => {
    const link = {
      id: 1,
      teacherId: 7,
      teachingId: 1,
      courseType: 'TD' as const,
      hours: new Prisma.Decimal(12.5),
      teacher: teacher(7, 'Durand'),
    };
    // Seuls les champs lus par la conversion sont fournis
    expect(assignmentFromLink(link as unknown as Parameters<typeof assignmentFromLink>[0])).toEqual(
      {
        teacherId: 7,
        teachingId: 1,
        courseType: 'TD',
        hours: 12.5,
        teacher: {
          id: 7,
          yearId: 3,
          userId: 107,
          acronym: 'T7',
          firstName: 'Prénom',
          lastName: 'Durand',
        },
      },
    );
  });
});

describe('tris', () => {
  it('par type de cours puis par nom', () => {
    const sorted = [
      assignment(1, 'TD', 'Bernard'),
      assignment(1, 'CM', 'Martin'),
      assignment(1, 'CM', 'Durand'),
    ].sort(byCourseTypeThenName);
    expect(sorted.map((a) => [a.courseType, a.teacher?.lastName])).toEqual([
      ['CM', 'Durand'],
      ['CM', 'Martin'],
      ['TD', 'Bernard'],
    ]);
  });

  it('par enseignement puis par nom', () => {
    const sorted = [
      assignment(2, 'CM', 'Albert'),
      assignment(1, 'TD', 'Martin'),
      assignment(1, 'CM', 'Durand'),
    ].sort(byTeachingThenName);
    expect(sorted.map((a) => [a.teachingId, a.teacher?.lastName])).toEqual([
      [1, 'Durand'],
      [1, 'Martin'],
      [2, 'Albert'],
    ]);
  });
});

describe('defaultAssignments', () => {
  it('rattache chaque enseignant en TD, sans heures', () => {
    expect(defaultAssignments([4, 5])).toEqual([
      { teacherId: 4, courseType: 'TD', hours: null },
      { teacherId: 5, courseType: 'TD', hours: null },
    ]);
  });
});
