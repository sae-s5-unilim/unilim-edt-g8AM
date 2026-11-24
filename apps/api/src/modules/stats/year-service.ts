import {
  SERVICE_EQUIVALENCE,
  dueHoursOf,
  type CourseType,
  type ServiceAdjustment,
  type ServiceHours,
  type ServiceTeacherName,
  type ServiceTeaching,
  type ServiceWeek,
  type TeacherCategoryRef,
  type TeacherYearService,
  type YearService,
} from '@unilim-edt/shared';

/** Un cours placé, avec les enseignants qui le font vraiment (les siens, sinon ceux du créneau). */
export interface ServiceEntry {
  weekId: number;
  teachingId: number;
  title: string;
  apogeeCode: string;
  promotion: string;
  courseType: CourseType;
  durationMinutes: number;
  teacherIds: number[];
}

export interface ServiceTeacher {
  id: number;
  acronym: string;
  firstName: string;
  lastName: string;
  category: TeacherCategoryRef | null;
  /** Ajustements de ses heures dues pour l'année, supprimés compris. */
  adjustments: ServiceAdjustment[];
  /** Rattachements `TeacherTeaching` : heures prévues par ressource et par type. */
  planned: {
    teachingId: number;
    title: string;
    apogeeCode: string;
    courseType: CourseType;
    hours: number | null;
  }[];
}

export interface YearServiceInput {
  yearId: number;
  weeks: { id: number; number: number; name: string }[];
  teachers: ServiceTeacher[];
  entries: ServiceEntry[];
  teachingId?: number;
  /** Ne rendre que cet enseignant (un enseignant connecté ne voit que lui-même). */
  onlyTeacherId?: number;
}

/** Arrondi au dixième, comme le reste des statistiques. */
const round = (hours: number): number => Math.round(hours * 10) / 10;

function hoursOf(entries: ServiceEntry[]): ServiceHours {
  const minutes: Record<CourseType, number> = { CM: 0, TD: 0, TP: 0, SAE: 0 };
  let equivalent = 0;
  for (const entry of entries) {
    minutes[entry.courseType] += entry.durationMinutes;
    equivalent += entry.durationMinutes * SERVICE_EQUIVALENCE[entry.courseType];
  }
  const total = minutes.CM + minutes.TD + minutes.TP + minutes.SAE;
  return {
    CM: round(minutes.CM / 60),
    TD: round(minutes.TD / 60),
    TP: round(minutes.TP / 60),
    SAE: round(minutes.SAE / 60),
    total: round(total / 60),
    equivalentTd: round(equivalent / 60),
  };
}

const groupBy = <K, T>(items: T[], key: (item: T) => K): Map<K, T[]> => {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return groups;
};

/**
 * Service de chaque enseignant d'une année, à partir des cours placés et des rattachements.
 * Avec `teachingId`, les heures ne portent que sur cette ressource et seuls ses enseignants
 * restent ; `serviceEquivalentTd` et les heures complémentaires gardent tout le service.
 */
export function buildYearService(input: YearServiceInput): YearService {
  const weekById = new Map(input.weeks.map((week) => [week.id, week]));
  const teachersByTeaching = new Map<number, Set<number>>();
  for (const entry of input.entries) {
    const ids = teachersByTeaching.get(entry.teachingId) ?? new Set<number>();
    entry.teacherIds.forEach((id) => ids.add(id));
    teachersByTeaching.set(entry.teachingId, ids);
  }
  const names = new Map<number, ServiceTeacherName>(
    input.teachers.map((t) => [
      t.id,
      { teacherId: t.id, acronym: t.acronym, firstName: t.firstName, lastName: t.lastName },
    ]),
  );
  const keep = (teachingId: number): boolean =>
    input.teachingId === undefined || teachingId === input.teachingId;

  const teachers: TeacherYearService[] = [];
  for (const teacher of input.teachers) {
    if (input.onlyTeacherId !== undefined && teacher.id !== input.onlyTeacherId) continue;
    const all = input.entries.filter((entry) => entry.teacherIds.includes(teacher.id));
    const mine = all.filter((entry) => keep(entry.teachingId));
    const planned = teacher.planned.filter((link) => keep(link.teachingId));
    if (input.teachingId !== undefined && mine.length === 0 && planned.length === 0) continue;

    const byTeaching = groupBy(mine, (entry) => entry.teachingId);
    // Une ressource rattachée sans aucun cours placé apparaît quand même, à 0 h.
    for (const link of planned) {
      if (!byTeaching.has(link.teachingId)) byTeaching.set(link.teachingId, []);
    }
    const teachings: ServiceTeaching[] = [...byTeaching].map(([teachingId, entries]) => {
      const links = planned.filter((link) => link.teachingId === teachingId);
      const first = entries[0] ?? links[0];
      return {
        teachingId,
        title: first?.title ?? '',
        apogeeCode: first?.apogeeCode ?? '',
        promotions: [...new Set(entries.map((entry) => entry.promotion))].sort(),
        hours: hoursOf(entries),
        planned: links.map((link) => ({ courseType: link.courseType, hours: link.hours })),
        otherTeachers: [...(teachersByTeaching.get(teachingId) ?? [])]
          .filter((id) => id !== teacher.id)
          .flatMap((id) => names.get(id) ?? [])
          .sort((a, b) => a.lastName.localeCompare(b.lastName)),
      };
    });
    teachings.sort((a, b) => b.hours.equivalentTd - a.hours.equivalentTd);

    const weeks: ServiceWeek[] = [...groupBy(mine, (entry) => entry.weekId)]
      .map(([weekId, entries]) => ({
        weekId,
        weekNumber: weekById.get(weekId)?.number ?? 0,
        weekName: weekById.get(weekId)?.name ?? '',
        hours: hoursOf(entries),
        teachings: [...groupBy(entries, (entry) => entry.teachingId)]
          .map(([teachingId, list]) => ({ teachingId, equivalentTd: hoursOf(list).equivalentTd }))
          .sort((a, b) => b.equivalentTd - a.equivalentTd),
      }))
      .sort((a, b) => a.weekNumber - b.weekNumber);

    const serviceEquivalentTd = hoursOf(all).equivalentTd;
    const dueHours = dueHoursOf(teacher.category?.dueHours ?? null, teacher.adjustments);
    teachers.push({
      teacherId: teacher.id,
      acronym: teacher.acronym,
      firstName: teacher.firstName,
      lastName: teacher.lastName,
      category: teacher.category,
      dueHours,
      adjustments: teacher.adjustments,
      hours: hoursOf(mine),
      serviceEquivalentTd,
      extraHours: dueHours === null ? null : round(Math.max(0, serviceEquivalentTd - dueHours)),
      teachings,
      weeks,
    });
  }
  teachers.sort(
    (a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName),
  );

  return {
    yearId: input.yearId,
    scope: input.onlyTeacherId === undefined ? 'all' : 'self',
    equivalence: SERVICE_EQUIVALENCE,
    weeks: [...input.weeks]
      .sort((a, b) => a.number - b.number)
      .map((week) => ({ weekId: week.id, weekNumber: week.number, weekName: week.name })),
    teachers,
  };
}
