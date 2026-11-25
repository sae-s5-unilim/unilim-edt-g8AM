import { Injectable } from '@nestjs/common';
import type { Week } from '@unilim-edt/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { courseWeekDates, toWeek } from './week-dating';

/** Date les semaines de cours d'une année à partir de la rentrée et des vacances actives. */
@Injectable()
export class WeekDatingService {
  constructor(private readonly prisma: PrismaService) {}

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
      return weeks.map(toWeek);
    }

    const activeVacations = await this.prisma.holiday.findMany({
      where: { yearId, isVacation: true, isActive: true },
    });

    const dates = courseWeekDates(year.startDate, weeks.length, activeVacations);
    for (const [index, week] of weeks.entries()) {
      await this.prisma.week.update({ where: { id: week.id }, data: dates[index]! });
    }

    const updated = await this.prisma.week.findMany({
      where: { yearId },
      orderBy: { number: 'asc' },
    });
    return updated.map(toWeek);
  }
}
