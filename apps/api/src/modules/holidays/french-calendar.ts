/**
 * Calendrier français calculé sans réseau : jours fériés et vacances scolaires par zone. Sert de
 * repli quand les sources officielles ne répondent pas, et au jeu de démo.
 */

export interface VacationPeriod {
  name: string;
  startDate: string;
  endDate: string;
}

/** Période donnée en « MM-JJ », placée ensuite dans une année civile. */
type MonthDayRange = readonly [start: string, end: string];

interface ZoneVacations {
  hiver: MonthDayRange;
  printemps: MonthDayRange;
}

interface ZoneCalendar {
  /** Dates publiées, par année scolaire (« 2024-2025 »). */
  known: Record<string, ZoneVacations>;
  /** Dates habituelles, pour une année scolaire absente de `known`. */
  usual: ZoneVacations;
}

type ZoneKey = 'A' | 'B' | 'C' | 'CORSE';

const ZONE_CALENDARS: Record<ZoneKey, ZoneCalendar> = {
  // Zone A par défaut (Limoges, Lyon, Bordeaux, Clermont-Ferrand, Grenoble, etc.)
  A: {
    known: {
      '2024-2025': { hiver: ['02-22', '03-09'], printemps: ['04-19', '05-04'] },
      '2025-2026': { hiver: ['02-07', '02-22'], printemps: ['04-04', '04-19'] },
    },
    usual: { hiver: ['02-22', '03-09'], printemps: ['04-19', '05-04'] },
  },
  B: {
    known: {
      '2024-2025': { hiver: ['02-08', '02-23'], printemps: ['04-05', '04-21'] },
      '2025-2026': { hiver: ['02-14', '03-01'], printemps: ['04-11', '04-26'] },
    },
    usual: { hiver: ['02-08', '02-23'], printemps: ['04-05', '04-21'] },
  },
  C: {
    known: {
      '2024-2025': { hiver: ['02-15', '03-02'], printemps: ['04-12', '04-27'] },
      '2025-2026': { hiver: ['02-21', '03-08'], printemps: ['04-18', '05-03'] },
    },
    usual: { hiver: ['02-15', '03-02'], printemps: ['04-12', '04-27'] },
  },
  CORSE: {
    known: {
      '2024-2025': { hiver: ['02-15', '03-02'], printemps: ['04-12', '04-27'] },
    },
    usual: { hiver: ['02-14', '03-01'], printemps: ['04-11', '04-26'] },
  },
};

/** Toussaint et Noël, communes à toute la France métropolitaine. */
interface AutumnAndChristmas {
  toussaint: MonthDayRange;
  /** Commence en décembre et finit en janvier de l'année suivante. */
  noel: MonthDayRange;
}

const AUTUMN_AND_CHRISTMAS_KNOWN: Record<string, AutumnAndChristmas> = {
  '2024-2025': { toussaint: ['10-19', '11-03'], noel: ['12-21', '01-05'] },
};

const AUTUMN_AND_CHRISTMAS_USUAL: AutumnAndChristmas = {
  toussaint: ['10-18', '11-02'],
  noel: ['12-20', '01-04'],
};

/**
 * Calcul du jour de Pâques (algorithme de Butcher / Meeus).
 */
export function computeEasterDate(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

/** Date « AAAA-MM-JJ » située `days` jours après Pâques de l'année civile `year`. */
function daysAfterEaster(year: number, days: number): string {
  const easter = computeEasterDate(year);
  const date = new Date(Date.UTC(year, easter.month - 1, easter.day));
  date.setUTCDate(date.getUTCDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/**
 * Génère les 11 jours fériés français d'une année civile.
 */
export function getFrenchPublicHolidays(year: number): Record<string, string> {
  return {
    [`${year}-01-01`]: '1er janvier (Jour de l’An)',
    [`${year}-05-01`]: '1er mai (Fête du Travail)',
    [`${year}-05-08`]: '8 mai (Victoire 1945)',
    [`${year}-07-14`]: '14 juillet (Fête Nationale)',
    [`${year}-08-15`]: '15 août (Assomption)',
    [`${year}-11-01`]: '1er novembre (Toussaint)',
    [`${year}-11-11`]: '11 novembre (Armistice 1918)',
    [`${year}-12-25`]: '25 décembre (Noël)',
    [daysAfterEaster(year, 1)]: 'Lundi de Pâques',
    [daysAfterEaster(year, 39)]: 'Ascension',
    [daysAfterEaster(year, 50)]: 'Lundi de Pentecôte',
  };
}

/** « Zone B », « zone b », « B » donnent `B` ; une zone vide ou inconnue vaut la Zone A. */
function zoneKey(zone: string): ZoneKey {
  const normalized = (zone || 'Zone A').toUpperCase().replace(/\s+/g, '');
  if (normalized.includes('ZONEB') || normalized === 'B') return 'B';
  if (normalized.includes('ZONEC') || normalized === 'C') return 'C';
  if (normalized.includes('CORSE')) return 'CORSE';
  return 'A';
}

/** Période « MM-JJ » dont le début et la fin tombent dans les années civiles indiquées. */
function period(
  name: string,
  [start, end]: MonthDayRange,
  startYear: number,
  endYear = startYear,
): VacationPeriod {
  return { name, startDate: `${startYear}-${start}`, endDate: `${endYear}-${end}` };
}

/**
 * Périodes de vacances scolaires / universitaires par zone (Zone A, Zone B, Zone C, Corse).
 */
export function getDefaultVacationsForZone(
  zone: string,
  startYear: number,
  endYear: number,
): VacationPeriod[] {
  const schoolYear = `${startYear}-${endYear}`;
  const common = AUTUMN_AND_CHRISTMAS_KNOWN[schoolYear] ?? AUTUMN_AND_CHRISTMAS_USUAL;
  const calendar = ZONE_CALENDARS[zoneKey(zone)];
  const zoneDates = calendar.known[schoolYear] ?? calendar.usual;
  const zoneLabel = zone || 'Zone A';

  return [
    period('Vacances de la Toussaint', common.toussaint, startYear),
    period('Vacances de Noël', common.noel, startYear, endYear),
    period(`Vacances d'Hiver (${zoneLabel})`, zoneDates.hiver, endYear),
    period(`Vacances de Printemps (${zoneLabel})`, zoneDates.printemps, endYear),
    // Pont de l'Ascension : du mercredi au dimanche
    {
      name: "Pont de l'Ascension",
      startDate: daysAfterEaster(endYear, 38),
      endDate: daysAfterEaster(endYear, 42),
    },
  ];
}

/**
 * Périodes de vacances scolaires / universitaires par défaut pour la Zone A (Académie de Limoges).
 */
export function getDefaultZoneAVacations(startYear: number, endYear: number): VacationPeriod[] {
  return getDefaultVacationsForZone('Zone A', startYear, endYear);
}
