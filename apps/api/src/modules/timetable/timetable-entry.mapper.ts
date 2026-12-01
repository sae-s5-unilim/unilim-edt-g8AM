import type { TimetableEntry, TimetablePostponement } from '@unilim-edt/shared';
import { toTimeOfDay } from '../../common/mappers';
import type { Prisma } from '../../generated/prisma/client';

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

const TEACHER_WITH_NAME = {
  select: {
    id: true,
    user: { select: { acronym: true, firstName: true, lastName: true } },
  },
} as const;

/** Ce qu'il faut lire d'un cours placé pour le rendre (`toEntry`). */
export const ENTRY_INCLUDE = {
  teaching: { select: { id: true, title: true, apogeeCode: true } },
  promotion: { select: { id: true, name: true } },
  group: { select: { id: true, name: true } },
  subgroup: { select: { id: true, name: true } },
  rooms: { select: { room: { select: { id: true, name: true } } } },
  teachers: { select: { teacher: TEACHER_WITH_NAME } },
  slot: {
    select: {
      teachers: { select: { teacher: TEACHER_WITH_NAME } },
      substituteTeacher: TEACHER_WITH_NAME,
    },
  },
  postponedTo: { select: POSTPONEMENT_SELECT },
  postponedFrom: { select: POSTPONEMENT_SELECT },
} satisfies Prisma.TimetableEntryInclude;

type EntryRow = Prisma.TimetableEntryGetPayload<{ include: typeof ENTRY_INCLUDE }>;

type NamedTeacher = Prisma.TeacherGetPayload<typeof TEACHER_WITH_NAME>;

const toTeacher = (teacher: NamedTeacher): TimetableEntry['teachers'][number] => ({
  id: teacher.id,
  acronym: teacher.user.acronym ?? '',
  firstName: teacher.user.firstName,
  lastName: teacher.user.lastName,
});

/**
 * Enseignants d'un cours : les siens, ou à défaut ceux de son créneau prévisionnel et le
 * remplaçant de ce créneau (#335).
 */
function entryTeachers(row: EntryRow): TimetableEntry['teachers'] {
  if (row.teachers.length > 0) {
    return row.teachers.map((link) => toTeacher(link.teacher));
  }
  const teachers = (row.slot?.teachers ?? []).map((link) => toTeacher(link.teacher));
  const substitute = row.slot?.substituteTeacher;
  if (substitute && !teachers.some((teacher) => teacher.id === substitute.id)) {
    teachers.push(toTeacher(substitute));
  }
  return teachers;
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

export function toEntry(row: EntryRow): TimetableEntry {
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
    isExtraTimeIncluded: row.isExtraTimeIncluded,
    extraTimeMinutes: row.extraTimeMinutes,
    isAutonomous: row.isAutonomous,
    isLocked: row.isLocked,
    unplacedReason: row.unplacedReason,
    isReplaced: row.isReplaced,
    postponement: toPostponement(row),
    rooms: row.rooms.map((link) => link.room),
    teachers: entryTeachers(row),
  };
}
