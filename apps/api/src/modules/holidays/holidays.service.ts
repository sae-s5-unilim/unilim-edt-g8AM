import { Injectable } from '@nestjs/common';
import type { CreateHoliday, Holiday, UpdateHoliday, Week } from '@unilim-edt/shared';
import { PrismaService } from '../../prisma/prisma.service';

interface HolidayRow {
  id: number;
  yearId: number;
  name: string;
  startDate: Date;
  endDate: Date;
  isVacation: boolean;
  isActive: boolean;
}

const toHoliday = (row: HolidayRow): Holiday => ({
  id: row.id,
  yearId: row.yearId,
  name: row.name,
  startDate: row.startDate.toISOString().slice(0, 10),
  endDate: row.endDate.toISOString().slice(0, 10),
  isVacation: row.isVacation,
  isActive: row.isActive,
});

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

/**
 * Génère les 11 jours fériés français d'une année civile.
 */
export function getFrenchPublicHolidays(year: number): Record<string, string> {
  const pad = (n: number) => String(n).padStart(2, '0');
  const result: Record<string, string> = {
    [`${year}-01-01`]: '1er janvier (Jour de l’An)',
    [`${year}-05-01`]: '1er mai (Fête du Travail)',
    [`${year}-05-08`]: '8 mai (Victoire 1945)',
    [`${year}-07-14`]: '14 juillet (Fête Nationale)',
    [`${year}-08-15`]: '15 août (Assomption)',
    [`${year}-11-01`]: '1er novembre (Toussaint)',
    [`${year}-11-11`]: '11 novembre (Armistice 1918)',
    [`${year}-12-25`]: '25 décembre (Noël)',
  };

  const easter = computeEasterDate(year);
  const easterDate = new Date(Date.UTC(year, easter.month - 1, easter.day));

  const addDays = (base: Date, days: number): string => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + days);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  };

  result[addDays(easterDate, 1)] = 'Lundi de Pâques';
  result[addDays(easterDate, 39)] = 'Ascension';
  result[addDays(easterDate, 50)] = 'Lundi de Pentecôte';

  return result;
}

/**
 * Périodes de vacances scolaires / universitaires par zone (Zone A, Zone B, Zone C, Corse).
 */
export function getDefaultVacationsForZone(
  zone: string,
  startYear: number,
  endYear: number,
): Array<{ name: string; startDate: string; endDate: string }> {
  const normZone = (zone || 'Zone A').toUpperCase().replace(/\s+/g, '');

  // 1. Toussaint et Noël (communes à toute la France métropolitaine)
  let toussaintStart = `${startYear}-10-18`;
  let toussaintEnd = `${startYear}-11-02`;
  let noelStart = `${startYear}-12-20`;
  let noelEnd = `${endYear}-01-04`;

  if (startYear === 2024 && endYear === 2025) {
    toussaintStart = '2024-10-19';
    toussaintEnd = '2024-11-03';
    noelStart = '2024-12-21';
    noelEnd = '2025-01-05';
  } else if (startYear === 2025 && endYear === 2026) {
    toussaintStart = '2025-10-18';
    toussaintEnd = '2025-11-02';
    noelStart = '2025-12-20';
    noelEnd = '2026-01-04';
  }

  // 2. Pont de l'Ascension (calculé à partir de la date de Pâques)
  const easter = computeEasterDate(endYear);
  const easterDate = new Date(Date.UTC(endYear, easter.month - 1, easter.day));
  const pad = (n: number) => String(n).padStart(2, '0');
  const addDays = (base: Date, days: number): string => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + days);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  };
  const ascensionWednesday = addDays(easterDate, 38);
  const ascensionSunday = addDays(easterDate, 42);

  // 3. Vacances d'Hiver et de Printemps selon la Zone
  let hiverStart: string;
  let hiverEnd: string;
  let printempsStart: string;
  let printempsEnd: string;

  if (normZone.includes('ZONEB') || normZone === 'B') {
    if (startYear === 2024 && endYear === 2025) {
      hiverStart = '2025-02-08';
      hiverEnd = '2025-02-23';
      printempsStart = '2025-04-05';
      printempsEnd = '2025-04-21';
    } else if (startYear === 2025 && endYear === 2026) {
      hiverStart = '2026-02-14';
      hiverEnd = '2026-03-01';
      printempsStart = '2026-04-11';
      printempsEnd = '2026-04-26';
    } else {
      hiverStart = `${endYear}-02-08`;
      hiverEnd = `${endYear}-02-23`;
      printempsStart = `${endYear}-04-05`;
      printempsEnd = `${endYear}-04-21`;
    }
  } else if (normZone.includes('ZONEC') || normZone === 'C') {
    if (startYear === 2024 && endYear === 2025) {
      hiverStart = '2025-02-15';
      hiverEnd = '2025-03-02';
      printempsStart = '2025-04-12';
      printempsEnd = '2025-04-27';
    } else if (startYear === 2025 && endYear === 2026) {
      hiverStart = '2026-02-21';
      hiverEnd = '2026-03-08';
      printempsStart = '2026-04-18';
      printempsEnd = '2026-05-03';
    } else {
      hiverStart = `${endYear}-02-15`;
      hiverEnd = `${endYear}-03-02`;
      printempsStart = `${endYear}-04-12`;
      printempsEnd = `${endYear}-04-27`;
    }
  } else if (normZone.includes('CORSE')) {
    if (startYear === 2024 && endYear === 2025) {
      hiverStart = '2025-02-15';
      hiverEnd = '2025-03-02';
      printempsStart = '2025-04-12';
      printempsEnd = '2025-04-27';
    } else {
      hiverStart = `${endYear}-02-14`;
      hiverEnd = `${endYear}-03-01`;
      printempsStart = `${endYear}-04-11`;
      printempsEnd = `${endYear}-04-26`;
    }
  } else {
    // Zone A par défaut (Limoges, Lyon, Bordeaux, Clermont-Ferrand, Grenoble, etc.)
    if (startYear === 2024 && endYear === 2025) {
      hiverStart = '2025-02-22';
      hiverEnd = '2025-03-09';
      printempsStart = '2025-04-19';
      printempsEnd = '2025-05-04';
    } else if (startYear === 2025 && endYear === 2026) {
      hiverStart = '2026-02-07';
      hiverEnd = '2026-02-22';
      printempsStart = '2026-04-04';
      printempsEnd = '2026-04-19';
    } else {
      hiverStart = `${endYear}-02-22`;
      hiverEnd = `${endYear}-03-09`;
      printempsStart = `${endYear}-04-19`;
      printempsEnd = `${endYear}-05-04`;
    }
  }

  const zoneLabel = zone || 'Zone A';

  return [
    { name: 'Vacances de la Toussaint', startDate: toussaintStart, endDate: toussaintEnd },
    { name: 'Vacances de Noël', startDate: noelStart, endDate: noelEnd },
    { name: `Vacances d'Hiver (${zoneLabel})`, startDate: hiverStart, endDate: hiverEnd },
    {
      name: `Vacances de Printemps (${zoneLabel})`,
      startDate: printempsStart,
      endDate: printempsEnd,
    },
    { name: "Pont de l'Ascension", startDate: ascensionWednesday, endDate: ascensionSunday },
  ];
}

/**
 * Périodes de vacances scolaires / universitaires par défaut pour la Zone A (Académie de Limoges).
 */
export function getDefaultZoneAVacations(
  startYear: number,
  endYear: number,
): Array<{ name: string; startDate: string; endDate: string }> {
  return getDefaultVacationsForZone('Zone A', startYear, endYear);
}

@Injectable()
export class HolidaysService {
  constructor(private readonly prisma: PrismaService) {}

  async list(yearId: number): Promise<Holiday[]> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const rows = await this.prisma.holiday.findMany({
      where: { yearId },
      orderBy: { startDate: 'asc' },
    });
    return rows.map(toHoliday);
  }

  async create(yearId: number, input: CreateHoliday): Promise<Holiday> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const row = await this.prisma.holiday.create({
      data: {
        yearId,
        name: input.name,
        startDate: new Date(`${input.startDate}T00:00:00.000Z`),
        endDate: new Date(`${input.endDate}T00:00:00.000Z`),
        isVacation: input.isVacation,
        isActive: input.isActive,
      },
    });

    if (row.isVacation && row.isActive) {
      await this.recalculateWeeks(yearId);
    }

    return toHoliday(row);
  }

  async update(id: number, input: UpdateHoliday): Promise<Holiday> {
    const existing = await this.prisma.holiday.findUniqueOrThrow({ where: { id } });
    const data: {
      name?: string;
      startDate?: Date;
      endDate?: Date;
      isVacation?: boolean;
      isActive?: boolean;
    } = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.startDate !== undefined)
      data.startDate = new Date(`${input.startDate}T00:00:00.000Z`);
    if (input.endDate !== undefined) data.endDate = new Date(`${input.endDate}T00:00:00.000Z`);
    if (input.isVacation !== undefined) data.isVacation = input.isVacation;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    const updated = await this.prisma.holiday.update({
      where: { id },
      data,
    });

    if (existing.isVacation || updated.isVacation) {
      await this.recalculateWeeks(updated.yearId);
    }

    return toHoliday(updated);
  }

  async delete(id: number): Promise<void> {
    const holiday = await this.prisma.holiday.findUniqueOrThrow({ where: { id } });
    await this.prisma.holiday.delete({ where: { id } });
    if (holiday.isVacation) {
      await this.recalculateWeeks(holiday.yearId);
    }
  }

  /**
   * Tente de récupérer les vacances depuis l'API officielle data.education.gouv.fr,
   * ou se replie sur les calendriers de référence par zone (Zone A, Zone B, Zone C, Corse).
   */
  async fetchVacations(
    zone: string,
    startYear: number,
    endYear: number,
  ): Promise<Array<{ name: string; startDate: string; endDate: string }>> {
    try {
      const schoolYearStr = `${startYear}-${endYear}`;
      const url =
        'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?limit=100';
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Unilim-Edt/1.0' },
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{
            description?: string;
            start_date?: string;
            end_date?: string;
            zones?: string;
            annee_scolaire?: string;
          }>;
        };
        const matching = (data.results ?? []).filter(
          (r) =>
            r.annee_scolaire === schoolYearStr &&
            r.zones?.toLowerCase().includes(zone.toLowerCase()) &&
            r.description &&
            r.start_date &&
            r.end_date,
        );
        if (matching.length > 0) {
          const map = new Map<string, { name: string; startDate: string; endDate: string }>();
          for (const item of matching) {
            const desc = item.description!;
            const s = item.start_date!.slice(0, 10);
            const e = item.end_date!.slice(0, 10);
            const key = `${desc}|${s}`;
            if (!map.has(key)) {
              map.set(key, { name: `${desc} (${zone})`, startDate: s, endDate: e });
            }
          }
          return Array.from(map.values());
        }
      }
    } catch {
      // Ignorer l'erreur réseau / timeout et utiliser le fallback standard par zone
    }

    return getDefaultVacationsForZone(zone, startYear, endYear);
  }

  /**
   * Synchronise les jours fériés officiels depuis l'API calendrier.api.gouv.fr
   * et les vacances scolaires selon la zone configurée (ou spécifiée).
   */
  async syncOfficialHolidays(
    yearId: number,
    customZone?: string,
  ): Promise<{ message: string; count: number; holidays: Holiday[] }> {
    const year = await this.prisma.year.findUniqueOrThrow({ where: { id: yearId } });
    const zone = customZone || year.schoolZone || 'Zone A';

    if (customZone && customZone !== year.schoolZone) {
      await this.prisma.year.update({
        where: { id: yearId },
        data: { schoolZone: customZone },
      });
    }

    // Extraire les années civiles couvertes
    const match = year.name.match(/(\d{4})\s*[-/]\s*(\d{4})/);
    let startYear = year.startDate ? new Date(year.startDate).getUTCFullYear() : 2024;
    let endYear = startYear + 1;

    if (match) {
      startYear = Number(match[1]);
      endYear = Number(match[2]);
    }

    const civilYears = [startYear, endYear];
    const holidaysMap: Record<string, string> = {};

    for (const cy of civilYears) {
      try {
        const res = await fetch(
          `https://calendrier.api.gouv.fr/jours-feries/metropole/${cy}.json`,
          {
            signal: AbortSignal.timeout(4000),
          },
        );
        if (res.ok) {
          const json = (await res.json()) as Record<string, string>;
          Object.assign(holidaysMap, json);
        } else {
          Object.assign(holidaysMap, getFrenchPublicHolidays(cy));
        }
      } catch {
        Object.assign(holidaysMap, getFrenchPublicHolidays(cy));
      }
    }

    // Récupérer les vacances scolaires pour la zone configurée
    const vacations = await this.fetchVacations(zone, startYear, endYear);

    // Supprimer les anciennes vacances scolaires pour cette année pour remplacer proprement
    await this.prisma.holiday.deleteMany({
      where: { yearId, isVacation: true },
    });

    // Insérer / mettre à jour en base
    const entriesToUpsert: Array<{
      name: string;
      startDate: string;
      endDate: string;
      isVacation: boolean;
    }> = [];

    // Filtrer les jours fériés qui tombent pendant l'année scolaire (septembre à août)
    const minDate = `${startYear}-09-01`;
    const maxDate = `${endYear}-08-31`;

    for (const [date, name] of Object.entries(holidaysMap)) {
      if (date >= minDate && date <= maxDate) {
        entriesToUpsert.push({
          name,
          startDate: date,
          endDate: date,
          isVacation: false,
        });
      }
    }

    for (const v of vacations) {
      entriesToUpsert.push({
        name: v.name,
        startDate: v.startDate,
        endDate: v.endDate,
        isVacation: true,
      });
    }

    for (const entry of entriesToUpsert) {
      if (entry.isVacation) {
        await this.prisma.holiday.create({
          data: {
            yearId,
            name: entry.name,
            startDate: new Date(`${entry.startDate}T00:00:00.000Z`),
            endDate: new Date(`${entry.endDate}T00:00:00.000Z`),
            isVacation: true,
            isActive: true,
          },
        });
      } else {
        const existing = await this.prisma.holiday.findFirst({
          where: {
            yearId,
            name: entry.name,
            startDate: new Date(`${entry.startDate}T00:00:00.000Z`),
          },
        });

        if (!existing) {
          await this.prisma.holiday.create({
            data: {
              yearId,
              name: entry.name,
              startDate: new Date(`${entry.startDate}T00:00:00.000Z`),
              endDate: new Date(`${entry.endDate}T00:00:00.000Z`),
              isVacation: false,
              isActive: true,
            },
          });
        }
      }
    }

    await this.recalculateWeeks(yearId);

    const holidays = await this.list(yearId);
    return {
      message: `Synchronisation réussie (${entriesToUpsert.length} jours fériés et vacances pour la ${zone} pris en compte).`,
      count: holidays.length,
      holidays,
    };
  }

  /**
   * Recalcule les dates de début (lundi) et de fin (samedi) pour chaque semaine de cours,
   * en sautant les semaines complètes couvertes par des vacances actives.
   */
  async recalculateWeeks(yearId: number): Promise<Week[]> {
    const year = await this.prisma.year.findUniqueOrThrow({
      where: { id: yearId },
      select: { startDate: true },
    });

    const weeks = await this.prisma.week.findMany({
      where: { yearId },
      orderBy: { number: 'asc' },
    });

    if (!year.startDate || weeks.length === 0) {
      return weeks.map((w) => ({
        id: w.id,
        yearId: w.yearId,
        number: w.number,
        name: w.name,
        startDate: w.startDate ? w.startDate.toISOString().slice(0, 10) : null,
        endDate: w.endDate ? w.endDate.toISOString().slice(0, 10) : null,
        isCompleted: w.isCompleted,
      }));
    }

    const activeVacations = await this.prisma.holiday.findMany({
      where: { yearId, isVacation: true, isActive: true },
    });

    const isWeekInVacation = (monday: Date): boolean => {
      let daysInVacation = 0;
      for (let d = 0; d < 5; d++) {
        const day = new Date(monday);
        day.setUTCDate(day.getUTCDate() + d);
        const dayTime = day.getTime();
        const inVac = activeVacations.some((v) => {
          const s = new Date(v.startDate).getTime();
          const e = new Date(v.endDate).getTime();
          return dayTime >= s && dayTime <= e;
        });
        if (inVac) daysInVacation++;
      }
      return daysInVacation >= 3;
    };

    const cur = new Date(year.startDate);

    for (const week of weeks) {
      // Les semaines de vacances scolaires ne sont pas comptées dans les semaines de cours
      while (isWeekInVacation(cur)) {
        cur.setUTCDate(cur.getUTCDate() + 7);
      }

      const weekStart = new Date(cur);
      const weekEnd = new Date(cur);
      weekEnd.setUTCDate(weekEnd.getUTCDate() + 5); // Lundi + 5 = Samedi

      await this.prisma.week.update({
        where: { id: week.id },
        data: {
          startDate: weekStart,
          endDate: weekEnd,
        },
      });

      cur.setUTCDate(cur.getUTCDate() + 7);
    }

    const updated = await this.prisma.week.findMany({
      where: { yearId },
      orderBy: { number: 'asc' },
    });

    return updated.map((w) => ({
      id: w.id,
      yearId: w.yearId,
      number: w.number,
      name: w.name,
      startDate: w.startDate ? w.startDate.toISOString().slice(0, 10) : null,
      endDate: w.endDate ? w.endDate.toISOString().slice(0, 10) : null,
      isCompleted: w.isCompleted,
    }));
  }
}
