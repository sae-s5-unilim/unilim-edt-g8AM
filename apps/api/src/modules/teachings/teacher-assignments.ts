import type { TeacherTeachingAssignment } from '@unilim-edt/shared';
import type { CourseType, Prisma } from '../../generated/prisma/client';

const TEACHER_NAME = { select: { acronym: true, firstName: true, lastName: true } } as const;

/** Un enseignant sur un créneau prévisionnel, avec ce qu'il faut pour le rattachement. */
export const SLOT_TEACHER_SELECT = {
  teacherId: true,
  slot: { select: { teachingId: true, courseType: true } },
  teacher: { select: { id: true, yearId: true, userId: true, user: TEACHER_NAME } },
} satisfies Prisma.SlotTeacherSelect;

/** Un rattachement déclaré à la main (table `teacher_teachings`), avec l'enseignant. */
export const TEACHER_LINK_INCLUDE = {
  teacher: { include: { user: TEACHER_NAME } },
} satisfies Prisma.TeacherTeachingInclude;

type SlotTeacherRow = Prisma.SlotTeacherGetPayload<{ select: typeof SLOT_TEACHER_SELECT }>;
type TeacherLinkRow = Prisma.TeacherTeachingGetPayload<{ include: typeof TEACHER_LINK_INCLUDE }>;

/**
 * Rattachements tirés du prévisionnel : un par enseignant, enseignement et type de cours, quel
 * que soit le nombre de créneaux. Les heures n'y sont pas fixées.
 */
export function assignmentsFromSlots(rows: SlotTeacherRow[]): TeacherTeachingAssignment[] {
  const byKey = new Map<string, TeacherTeachingAssignment>();
  for (const row of rows) {
    const key = `${row.slot.teachingId}-${row.teacherId}-${row.slot.courseType}`;
    if (!byKey.has(key)) {
      byKey.set(key, {
        teacherId: row.teacherId,
        teachingId: row.slot.teachingId,
        courseType: row.slot.courseType,
        hours: null,
        teacher: {
          id: row.teacher.id,
          userId: row.teacher.userId,
          acronym: row.teacher.user.acronym,
          firstName: row.teacher.user.firstName,
          lastName: row.teacher.user.lastName,
        },
      });
    }
  }
  return [...byKey.values()];
}

/** Un rattachement déclaré ; l'enseignant y porte aussi son année (`yearId`). */
export function assignmentFromLink(link: TeacherLinkRow): TeacherTeachingAssignment {
  const teacher = {
    id: link.teacher.id,
    yearId: link.teacher.yearId,
    userId: link.teacher.userId,
    acronym: link.teacher.user.acronym,
    firstName: link.teacher.user.firstName,
    lastName: link.teacher.user.lastName,
  };
  return {
    teacherId: link.teacherId,
    teachingId: link.teachingId,
    courseType: link.courseType,
    hours: link.hours !== null ? Number(link.hours) : null,
    teacher,
  };
}

const lastNameOf = (assignment: TeacherTeachingAssignment): string =>
  assignment.teacher?.lastName ?? '';

/** Tri des enseignants d'un enseignement : par type de cours, puis par nom. */
export const byCourseTypeThenName = (
  a: TeacherTeachingAssignment,
  b: TeacherTeachingAssignment,
): number =>
  a.courseType !== b.courseType
    ? a.courseType.localeCompare(b.courseType)
    : lastNameOf(a).localeCompare(lastNameOf(b));

/** Tri des rattachements d'une année : par enseignement, puis par nom. */
export const byTeachingThenName = (
  a: TeacherTeachingAssignment,
  b: TeacherTeachingAssignment,
): number =>
  a.teachingId !== b.teachingId
    ? a.teachingId - b.teachingId
    : lastNameOf(a).localeCompare(lastNameOf(b));

/** Rattachements par défaut d'une liste d'identifiants (ancien format du corps) : en TD. */
export function defaultAssignments(
  teacherIds: number[],
): Array<{ teacherId: number; courseType: CourseType; hours: null }> {
  return teacherIds.map((teacherId) => ({ teacherId, courseType: 'TD', hours: null }));
}
