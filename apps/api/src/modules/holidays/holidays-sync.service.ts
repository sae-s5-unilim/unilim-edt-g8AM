import { Injectable } from '@nestjs/common';
import type { Holiday } from '@unilim-edt/shared';
import { PrismaService } from '../../prisma/prisma.service';
import type { VacationPeriod } from './jours-feries-vacances';
import { HolidaysService, toDateColumn } from './holidays.service';
import { OfficialCalendarClient } from './official-calendar.client';
import { WeekDatingService } from './week-dating.service';

/** Jour férié ou période de vacances à enregistrer, dates en « AAAA-MM-JJ ». */
interface CalendarEntry {
  name: string;
  startDate: string;
  endDate: string;
  isVacation: boolean;
}

/**
 * Années civiles couvertes par une année universitaire : lues dans son nom (« 2025-2026 »,
 * « 2025 / 2026 »), sinon déduites de sa date de rentrée (2024 sans rentrée).
 */
export function civilYearsOf(
  name: string,
  startDate: Date | null,
): { startYear: number; endYear: number } {
  const match = name.match(/(\d{4})\s*[-/]\s*(\d{4})/);
  if (match) {
    return { startYear: Number(match[1]), endYear: Number(match[2]) };
  }
  const startYear = startDate ? new Date(startDate).getUTCFullYear() : 2024;
  return { startYear, endYear: startYear + 1 };
}

/**
 * Jours fériés et vacances à enregistrer : les jours fériés de l'année scolaire (septembre à
 * août), puis les vacances.
 */
export function calendarEntries(
  publicHolidays: Record<string, string>,
  vacations: VacationPeriod[],
  startYear: number,
  endYear: number,
): CalendarEntry[] {
  const minDate = `${startYear}-09-01`;
  const maxDate = `${endYear}-08-31`;
  const holidays = Object.entries(publicHolidays)
    .filter(([date]) => date >= minDate && date <= maxDate)
    .map(([date, name]) => ({ name, startDate: date, endDate: date, isVacation: false }));
  return [...holidays, ...vacations.map((vacation) => ({ ...vacation, isVacation: true }))];
}

/**
 * Synchronise les jours fériés et les vacances d'une année avec les sources officielles. Les
 * vacances sont remplacées en entier (y compris celles saisies à la main) ; les jours fériés déjà
 * présents sont conservés.
 */
@Injectable()
export class HolidaysSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly officialCalendar: OfficialCalendarClient,
    private readonly holidays: HolidaysService,
    private readonly weekDating: WeekDatingService,
  ) {}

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

    const { startYear, endYear } = civilYearsOf(year.name, year.startDate);
    const publicHolidays = {
      ...(await this.officialCalendar.publicHolidays(startYear)),
      ...(await this.officialCalendar.publicHolidays(endYear)),
    };
    const vacations = await this.officialCalendar.vacations(zone, startYear, endYear);

    // Supprimer les anciennes vacances scolaires pour cette année pour remplacer proprement
    await this.prisma.holiday.deleteMany({
      where: { yearId, isVacation: true },
    });

    const entries = calendarEntries(publicHolidays, vacations, startYear, endYear);
    for (const entry of entries) {
      await this.save(yearId, entry);
    }

    await this.weekDating.recalculateWeeks(yearId);

    const holidays = await this.holidays.list(yearId);
    return {
      message: `Synchronisation réussie (${entries.length} jours fériés et vacances pour la ${zone} pris en compte).`,
      count: holidays.length,
      holidays,
    };
  }

  /** Enregistre une période de vacances, ou un jour férié qui n'est pas déjà là. */
  private async save(yearId: number, entry: CalendarEntry): Promise<void> {
    const startDate = toDateColumn(entry.startDate);
    if (!entry.isVacation) {
      const existing = await this.prisma.holiday.findFirst({
        where: { yearId, name: entry.name, startDate },
      });
      if (existing) {
        return;
      }
    }
    await this.prisma.holiday.create({
      data: {
        yearId,
        name: entry.name,
        startDate,
        endDate: toDateColumn(entry.endDate),
        isVacation: entry.isVacation,
        isActive: true,
      },
    });
  }
}
