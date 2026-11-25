import { Injectable } from '@nestjs/common';
import {
  getDefaultVacationsForZone,
  getFrenchPublicHolidays,
  type VacationPeriod,
} from './jours-feries-vacances';

const PUBLIC_HOLIDAYS_URL = 'https://calendrier.api.gouv.fr/jours-feries/metropole';
const SCHOOL_CALENDAR_URL =
  'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?limit=100';

/** Une ligne du calendrier scolaire de data.education.gouv.fr. */
export interface SchoolCalendarRecord {
  description?: string;
  start_date?: string;
  end_date?: string;
  zones?: string;
  annee_scolaire?: string;
}

/**
 * Vacances de l'année scolaire et de la zone demandées, sans doublon : le jeu de données répète
 * une même période pour chaque académie de la zone.
 */
export function vacationsFromRecords(
  records: SchoolCalendarRecord[],
  zone: string,
  startYear: number,
  endYear: number,
): VacationPeriod[] {
  const schoolYear = `${startYear}-${endYear}`;
  const byKey = new Map<string, VacationPeriod>();
  for (const record of records) {
    const { description, start_date, end_date } = record;
    if (
      record.annee_scolaire !== schoolYear ||
      !record.zones?.toLowerCase().includes(zone.toLowerCase()) ||
      !description ||
      !start_date ||
      !end_date
    ) {
      continue;
    }
    const startDate = start_date.slice(0, 10);
    const key = `${description}|${startDate}`;
    if (!byKey.has(key)) {
      byKey.set(key, {
        name: `${description} (${zone})`,
        startDate,
        endDate: end_date.slice(0, 10),
      });
    }
  }
  return [...byKey.values()];
}

/**
 * Sources officielles du calendrier : calendrier.api.gouv.fr pour les jours fériés,
 * data.education.gouv.fr pour les vacances. Quand une source ne répond pas, les jours fériés et
 * vacances calculés (`jours-feries-vacances.ts`) prennent le relais : la synchronisation ne dépend
 * jamais du réseau.
 */
@Injectable()
export class OfficialCalendarClient {
  /** Jours fériés d'une année civile, « AAAA-MM-JJ » → nom. */
  async publicHolidays(civilYear: number): Promise<Record<string, string>> {
    try {
      const res = await fetch(`${PUBLIC_HOLIDAYS_URL}/${civilYear}.json`, {
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        return (await res.json()) as Record<string, string>;
      }
    } catch {
      // Réseau indisponible ou délai dépassé : on calcule les jours fériés
    }
    return getFrenchPublicHolidays(civilYear);
  }

  /**
   * Vacances scolaires d'une zone, depuis data.education.gouv.fr, ou les calendriers de référence
   * par zone (Zone A, Zone B, Zone C, Corse) si l'API ne répond pas ou ne connaît pas l'année.
   */
  async vacations(zone: string, startYear: number, endYear: number): Promise<VacationPeriod[]> {
    try {
      const res = await fetch(SCHOOL_CALENDAR_URL, {
        headers: { 'User-Agent': 'Unilim-Edt/1.0' },
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const data = (await res.json()) as { results?: SchoolCalendarRecord[] };
        const vacations = vacationsFromRecords(data.results ?? [], zone, startYear, endYear);
        if (vacations.length > 0) {
          return vacations;
        }
      }
    } catch {
      // Ignorer l'erreur réseau / timeout et utiliser le fallback standard par zone
    }
    return getDefaultVacationsForZone(zone, startYear, endYear);
  }
}
