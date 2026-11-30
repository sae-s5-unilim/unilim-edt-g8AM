import type { Week } from '@unilim-edt/shared';

/** Vacances actives, bornes comprises. */
export interface VacationRange {
  startDate: Date;
  endDate: Date;
}

/** Jours ouvrés (lundi à vendredi) en vacances à partir desquels la semaine n'est pas une semaine de cours. */
const VACATION_WEEKDAYS_THRESHOLD = 3;

const addDays = (date: Date, days: number): Date => {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
};

const isInVacation = (day: Date, vacations: VacationRange[]): boolean => {
  const dayTime = day.getTime();
  return vacations.some(
    (vacation) =>
      dayTime >= new Date(vacation.startDate).getTime() &&
      dayTime <= new Date(vacation.endDate).getTime(),
  );
};

/** Vrai si au moins trois jours ouvrés de la semaine qui commence `monday` sont en vacances. */
export function isWeekInVacation(monday: Date, vacations: VacationRange[]): boolean {
  let daysInVacation = 0;
  for (let offset = 0; offset < 5; offset++) {
    if (isInVacation(addDays(monday, offset), vacations)) daysInVacation++;
  }
  return daysInVacation >= VACATION_WEEKDAYS_THRESHOLD;
}

/**
 * Dates (lundi et samedi) des `count` semaines de cours qui suivent la rentrée, en sautant les
 * semaines de vacances.
 */
export function courseWeekDates(
  firstMonday: Date,
  count: number,
  vacations: VacationRange[],
): Array<{ startDate: Date; endDate: Date }> {
  const dates: Array<{ startDate: Date; endDate: Date }> = [];
  let monday = new Date(firstMonday);
  while (dates.length < count) {
    if (!isWeekInVacation(monday, vacations)) {
      // Lundi + 5 = samedi
      dates.push({ startDate: monday, endDate: addDays(monday, 5) });
    }
    monday = addDays(monday, 7);
  }
  return dates;
}

export const toWeek = (row: {
  id: number;
  yearId: number;
  number: number;
  name: string;
  startDate: Date | null;
  endDate: Date | null;
  isCompleted: boolean;
}): Week => ({
  id: row.id,
  yearId: row.yearId,
  number: row.number,
  name: row.name,
  startDate: row.startDate ? row.startDate.toISOString().slice(0, 10) : null,
  endDate: row.endDate ? row.endDate.toISOString().slice(0, 10) : null,
  isCompleted: row.isCompleted,
});
