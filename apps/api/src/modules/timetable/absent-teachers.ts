import { type AbsentTeacherEntry, dureeReservee } from '@unilim-edt/shared';
import { type AvailabilityRule, toUnavailableRanges } from '../../common/availability';
import { toTimeOfDay } from '../../common/mappers';
import type { CourseType, Weekday } from '../../generated/prisma/enums';
import { strictRules } from './placement-rules';

/** Un cours posé dans la grille, avec ses enseignants effectifs. */
export interface PlacedCourse {
  id: number;
  title: string;
  courseType: CourseType;
  audience: string;
  weekday: Weekday;
  startTime: Date;
  durationMinutes: number;
  isEvaluation: boolean;
  isExtraTimeIncluded: boolean;
  extraTimeMinutes: number | null;
  teachers: Array<{ id: number; name: string }>;
}

export type TeacherRule = AvailabilityRule & {
  teacherId: number;
  weekday: Weekday;
  nature: string;
};

/**
 * Cours posés sur une indisponibilité stricte d'un de leurs enseignants, dans l'ordre de la semaine.
 * Même règle que le déplacement d'un cours : une plage seulement souhaitée ne compte pas.
 */
export function findAbsentTeacherEntries(
  courses: PlacedCourse[],
  rules: TeacherRule[],
): AbsentTeacherEntry[] {
  return courses.flatMap((course) => {
    const start = course.startTime.getUTCHours() * 60 + course.startTime.getUTCMinutes();
    const end = start + dureeReservee(course.durationMinutes, course);
    const dayRules = strictRules(rules, course.weekday);
    const absent = course.teachers.filter((teacher) =>
      toUnavailableRanges(dayRules.filter((rule) => rule.teacherId === teacher.id)).some(
        (range) => range.start < end && start < range.end,
      ),
    );
    if (absent.length === 0) return [];
    return [
      {
        id: course.id,
        title: course.title,
        courseType: course.courseType,
        audience: course.audience,
        weekday: course.weekday,
        startTime: toTimeOfDay(course.startTime),
        teachers: absent.map((teacher) => teacher.name),
      },
    ];
  });
}
