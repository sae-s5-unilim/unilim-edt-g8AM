/**
 * Liste du sélecteur de semaine de l'emploi du temps : recherche par nom de semaine, par date ou
 * par mois, et lignes à afficher (intertitres de mois, vacances entre deux semaines).
 */
import { hasDates, type DatedWeek } from './currentWeek';

export interface Vacation {
  name: string;
  startDate: string;
  endDate: string;
}

export type WeekRow =
  | { kind: 'month'; label: string }
  | { kind: 'vacation'; label: string }
  | { kind: 'week'; index: number };

export interface WeekSearch {
  /** Indices des semaines trouvées, dans l'ordre de l'année. */
  indices: number[];
  /** Phrase au-dessus des résultats : ce que la date cherchée donne. */
  message?: string;
}

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const MONTH_KEYS = MONTHS.map(normalize);

const pad = (value: number) => String(value).padStart(2, '0');

/** « 2024-12-24 » → « 24/12 ». */
export const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Mois d'une date « AAAA-MM-JJ », avec l'année : « novembre 2024 ». */
export const monthLabel = (iso: string) =>
  `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/** Mois cherché (trois lettres au moins, accents facultatifs) : son indice de 0 à 11. */
function monthOf(text: string): number {
  if (text.length < 3) return -1;
  return MONTH_KEYS.findIndex((month) => month.startsWith(text));
}

/**
 * Date tapée (« 12/03 », « 12/03/2025 », « 12.3.25 », « 12 mars », « 12 mars 2025 ») au format
 * « AAAA-MM-JJ ». Sans année : celle qui tombe dans l'année universitaire, qui commence avec la
 * première semaine.
 */
export function parseSearchDate(query: string, yearStart: string): string | null {
  const text = normalize(query);
  let day: number;
  let month: number;
  let year: number | null;
  const numeric = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(text);
  const written = /^(\d{1,2})\s+([a-z]+)\.?(?:\s+(\d{4}))?$/.exec(text);
  if (numeric) {
    day = Number(numeric[1]);
    month = Number(numeric[2]) - 1;
    year = numeric[3] ? Number(numeric[3]) : null;
  } else if (written) {
    day = Number(written[1]);
    month = monthOf(written[2]);
    year = written[3] ? Number(written[3]) : null;
  } else {
    return null;
  }
  if (month < 0 || month > 11) return null;
  if (year !== null && year < 100) year += 2000;
  const startYear = Number(yearStart.slice(0, 4));
  const resolvedYear =
    year ?? (`${startYear}-${pad(month + 1)}-${pad(day)}` < yearStart ? startYear + 1 : startYear);
  const date = new Date(Date.UTC(resolvedYear, month, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month) return null;
  return `${resolvedYear}-${pad(month + 1)}-${pad(day)}`;
}

/** Nombre de jours entre deux dates « AAAA-MM-JJ ». */
function daysBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
}

/** Semaine qui contient `date`, ou celle qui suit (vacances, dimanche) ; -1 hors de l'année. */
function weekAtOrAfter(weeks: readonly DatedWeek[], date: string): number {
  if (date < (weeks[0].startDate as string)) return -1;
  return weeks.findIndex((week) => date <= (week.endDate as string));
}

/** Semaines qui répondent à la recherche. */
export function searchWeeks(
  weeks: readonly DatedWeek[],
  query: string,
  vacations: readonly Vacation[],
): WeekSearch {
  const all = weeks.map((_, index) => index);
  const text = normalize(query);
  if (!text) return { indices: all };

  const name = /^(?:semaine\s*|s\s*)?(\d{1,2})$/.exec(text);
  if (name) {
    return {
      indices: all.filter((index) => String(weeks[index].week_number).startsWith(name[1])),
    };
  }
  if (!hasDates(weeks)) {
    return {
      indices: [],
      message: 'Les semaines de cette année n’ont pas de date : cherchez par numéro (« 12 »).',
    };
  }

  const date = parseSearchDate(text, weeks[0].startDate as string);
  if (date) {
    const index = weekAtOrAfter(weeks, date);
    const shown = `${shortDate(date)}/${date.slice(0, 4)}`;
    if (index === -1) return { indices: [], message: `Le ${shown} est en dehors de l’année.` };
    const week = weeks[index];
    if (date >= (week.startDate as string)) {
      return { indices: [index], message: `Le ${shown} tombe en S${week.week_number}.` };
    }
    const vacation = vacations.find((v) => v.startDate <= date && date <= v.endDate);
    return {
      indices: [index],
      message: `Le ${shown} : ${vacation?.name ?? 'pas de cours'}. Semaine de reprise :`,
    };
  }

  const month = monthOf(text);
  if (month !== -1) {
    const inMonth = (iso: string) => Number(iso.slice(5, 7)) - 1 === month;
    return {
      indices: all.filter(
        (index) =>
          inMonth(weeks[index].startDate as string) || inMonth(weeks[index].endDate as string),
      ),
    };
  }
  return { indices: [] };
}

/**
 * Lignes de la liste. Sans recherche et avec des dates, un intertitre à chaque nouveau mois et le
 * nom des vacances qui séparent deux semaines ; sinon, les semaines seules.
 */
export function weekRows(
  weeks: readonly DatedWeek[],
  indices: readonly number[],
  vacations: readonly Vacation[],
  withHeadings: boolean,
): WeekRow[] {
  if (!withHeadings || !hasDates(weeks)) {
    return indices.map((index) => ({ kind: 'week', index }));
  }
  const rows: WeekRow[] = [];
  let lastMonth = '';
  for (const index of indices) {
    const week = weeks[index];
    const start = week.startDate as string;
    const previousEnd = index > 0 ? (weeks[index - 1].endDate as string) : null;
    // Des semaines sautées entre les deux : les vacances qui chevauchent cet intervalle
    if (previousEnd && daysBetween(previousEnd, start) > 2) {
      for (const vacation of vacations) {
        if (vacation.endDate > previousEnd && vacation.startDate < start) {
          rows.push({ kind: 'vacation', label: vacation.name });
        }
      }
    }
    const month = monthLabel(start);
    if (month !== lastMonth) {
      rows.push({ kind: 'month', label: month });
      lastMonth = month;
    }
    rows.push({ kind: 'week', index });
  }
  return rows;
}
