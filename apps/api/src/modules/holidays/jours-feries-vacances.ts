/**
 * Jours fériés et vacances scolaires par zone, calculés sans réseau. Sert de repli quand les
 * sources officielles ne répondent pas, et au jeu de démo.
 */

export interface VacationPeriod {
  name: string;
  startDate: string;
  endDate: string;
}

/** Période donnée en « MM-JJ », placée ensuite dans une année civile. */
type PlageMoisJour = readonly [start: string, end: string];

interface VacancesDeZone {
  hiver: PlageMoisJour;
  printemps: PlageMoisJour;
}

interface CalendrierDeZone {
  /** Dates publiées, par année scolaire (« 2024-2025 »). */
  publiees: Record<string, VacancesDeZone>;
  /** Dates habituelles, pour une année scolaire absente de `publiees`. */
  habituelles: VacancesDeZone;
}

type CleZone = 'A' | 'B' | 'C' | 'CORSE';

const VACANCES_PAR_ZONE: Record<CleZone, CalendrierDeZone> = {
  // Zone A par défaut (Limoges, Lyon, Bordeaux, Clermont-Ferrand, Grenoble, etc.)
  A: {
    publiees: {
      '2024-2025': { hiver: ['02-22', '03-09'], printemps: ['04-19', '05-04'] },
      '2025-2026': { hiver: ['02-07', '02-22'], printemps: ['04-04', '04-19'] },
    },
    habituelles: { hiver: ['02-22', '03-09'], printemps: ['04-19', '05-04'] },
  },
  B: {
    publiees: {
      '2024-2025': { hiver: ['02-08', '02-23'], printemps: ['04-05', '04-21'] },
      '2025-2026': { hiver: ['02-14', '03-01'], printemps: ['04-11', '04-26'] },
    },
    habituelles: { hiver: ['02-08', '02-23'], printemps: ['04-05', '04-21'] },
  },
  C: {
    publiees: {
      '2024-2025': { hiver: ['02-15', '03-02'], printemps: ['04-12', '04-27'] },
      '2025-2026': { hiver: ['02-21', '03-08'], printemps: ['04-18', '05-03'] },
    },
    habituelles: { hiver: ['02-15', '03-02'], printemps: ['04-12', '04-27'] },
  },
  CORSE: {
    publiees: {
      '2024-2025': { hiver: ['02-15', '03-02'], printemps: ['04-12', '04-27'] },
    },
    habituelles: { hiver: ['02-14', '03-01'], printemps: ['04-11', '04-26'] },
  },
};

/** Toussaint et Noël, communes à toute la France métropolitaine. */
interface ToussaintEtNoel {
  toussaint: PlageMoisJour;
  /** Commence en décembre et finit en janvier de l'année suivante. */
  noel: PlageMoisJour;
}

const TOUSSAINT_ET_NOEL_PUBLIEES: Record<string, ToussaintEtNoel> = {
  '2024-2025': { toussaint: ['10-19', '11-03'], noel: ['12-21', '01-05'] },
};

const TOUSSAINT_ET_NOEL_HABITUELLES: ToussaintEtNoel = {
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

/** Date « AAAA-MM-JJ » située `jours` jours après Pâques de l'année civile `annee`. */
function joursApresPaques(annee: number, jours: number): string {
  const paques = computeEasterDate(annee);
  const date = new Date(Date.UTC(annee, paques.month - 1, paques.day));
  date.setUTCDate(date.getUTCDate() + jours);
  const deuxChiffres = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${deuxChiffres(date.getUTCMonth() + 1)}-${deuxChiffres(date.getUTCDate())}`;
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
    [joursApresPaques(year, 1)]: 'Lundi de Pâques',
    [joursApresPaques(year, 39)]: 'Ascension',
    [joursApresPaques(year, 50)]: 'Lundi de Pentecôte',
  };
}

/** « Zone B », « zone b », « B » donnent `B` ; une zone vide ou inconnue vaut la Zone A. */
function cleDeZone(zone: string): CleZone {
  const ecriture = (zone || 'Zone A').toUpperCase().replace(/\s+/g, '');
  if (ecriture.includes('ZONEB') || ecriture === 'B') return 'B';
  if (ecriture.includes('ZONEC') || ecriture === 'C') return 'C';
  if (ecriture.includes('CORSE')) return 'CORSE';
  return 'A';
}

/** Période « MM-JJ » dont le début et la fin tombent dans les années civiles indiquées. */
function periode(
  nom: string,
  [debut, fin]: PlageMoisJour,
  anneeDebut: number,
  anneeFin = anneeDebut,
): VacationPeriod {
  return { name: nom, startDate: `${anneeDebut}-${debut}`, endDate: `${anneeFin}-${fin}` };
}

/**
 * Périodes de vacances scolaires / universitaires par zone (Zone A, Zone B, Zone C, Corse).
 */
export function getDefaultVacationsForZone(
  zone: string,
  startYear: number,
  endYear: number,
): VacationPeriod[] {
  const anneeScolaire = `${startYear}-${endYear}`;
  const toussaintEtNoel =
    TOUSSAINT_ET_NOEL_PUBLIEES[anneeScolaire] ?? TOUSSAINT_ET_NOEL_HABITUELLES;
  const calendrierZone = VACANCES_PAR_ZONE[cleDeZone(zone)];
  const datesZone = calendrierZone.publiees[anneeScolaire] ?? calendrierZone.habituelles;
  const libelleZone = zone || 'Zone A';

  return [
    periode('Vacances de la Toussaint', toussaintEtNoel.toussaint, startYear),
    periode('Vacances de Noël', toussaintEtNoel.noel, startYear, endYear),
    periode(`Vacances d'Hiver (${libelleZone})`, datesZone.hiver, endYear),
    periode(`Vacances de Printemps (${libelleZone})`, datesZone.printemps, endYear),
    // Pont de l'Ascension : du mercredi au dimanche
    {
      name: "Pont de l'Ascension",
      startDate: joursApresPaques(endYear, 38),
      endDate: joursApresPaques(endYear, 42),
    },
  ];
}

/**
 * Périodes de vacances scolaires / universitaires par défaut pour la Zone A (Académie de Limoges).
 */
export function getDefaultZoneAVacations(startYear: number, endYear: number): VacationPeriod[] {
  return getDefaultVacationsForZone('Zone A', startYear, endYear);
}
