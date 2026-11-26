/**
 * Semaine sur laquelle s'ouvre l'emploi du temps. Les dates sont des chaînes « AAAA-MM-JJ » : elles
 * se comparent dans l'ordre alphabétique, sans fuseau horaire. Une semaine va du lundi au samedi.
 */
export interface DatedWeek {
  week_number: number;
  startDate?: string | null;
  endDate?: string | null;
}

/** Date du jour au format « AAAA-MM-JJ », dans le fuseau du navigateur. */
export function localIsoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Toutes les semaines ont leurs dates : il faut une date de rentrée à l'année. */
export function hasDates(weeks: readonly DatedWeek[]): boolean {
  return weeks.length > 0 && weeks.every((week) => week.startDate && week.endDate);
}

/**
 * Indice de la semaine en cours dans `weeks` (rangées par numéro). Pendant des vacances ou un
 * dimanche, c'est la semaine qui suit. -1 sans dates, avant la rentrée ou après la dernière
 * semaine : l'année affichée n'est pas en cours.
 */
export function currentWeekIndex(weeks: readonly DatedWeek[], today: string): number {
  if (!hasDates(weeks) || today < (weeks[0].startDate as string)) return -1;
  return weeks.findIndex((week) => today <= (week.endDate as string));
}

/**
 * Semaine à ouvrir : celle demandée dans l'adresse (`?semaine=`) si elle existe, sinon la semaine
 * en cours, sinon la première de l'année.
 */
export function openingWeekIndex(
  weeks: readonly DatedWeek[],
  today: string,
  requestedNumber?: number | null,
): number {
  if (requestedNumber != null) {
    const requested = weeks.findIndex((week) => week.week_number === requestedNumber);
    if (requested !== -1) return requested;
  }
  return Math.max(0, currentWeekIndex(weeks, today));
}

/** Numéro de semaine lu dans `?semaine=` ; rien si la valeur n'est pas un entier positif. */
export function weekNumberFromQuery(value: unknown): number | null {
  const raw: unknown = Array.isArray(value) ? (value as unknown[])[0] : value;
  if (typeof raw !== 'string' || !/^\d{1,3}$/.test(raw)) return null;
  const number = Number(raw);
  return number > 0 ? number : null;
}
