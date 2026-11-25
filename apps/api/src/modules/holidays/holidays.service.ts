import { Injectable } from '@nestjs/common';
import type { CreateHoliday, Holiday, UpdateHoliday } from '@unilim-edt/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { WeekDatingService } from './week-dating.service';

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

/** « AAAA-MM-JJ » → valeur d'une colonne `date` (minuit UTC). */
export const toDateColumn = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

/** Champs envoyés dans une modification, et eux seuls. */
function holidayChanges(input: UpdateHoliday): Prisma.HolidayUpdateInput {
  return {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.startDate !== undefined ? { startDate: toDateColumn(input.startDate) } : {}),
    ...(input.endDate !== undefined ? { endDate: toDateColumn(input.endDate) } : {}),
    ...(input.isVacation !== undefined ? { isVacation: input.isVacation } : {}),
    ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
  };
}

/**
 * Jours fériés et vacances saisis à la main. Une période de vacances décale les semaines de cours :
 * en ajouter, en modifier ou en supprimer une les redate.
 */
@Injectable()
export class HolidaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weekDating: WeekDatingService,
  ) {}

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
        startDate: toDateColumn(input.startDate),
        endDate: toDateColumn(input.endDate),
        isVacation: input.isVacation,
        isActive: input.isActive,
      },
    });

    if (row.isVacation && row.isActive) {
      await this.weekDating.recalculateWeeks(yearId);
    }

    return toHoliday(row);
  }

  async update(id: number, input: UpdateHoliday): Promise<Holiday> {
    const existing = await this.prisma.holiday.findUniqueOrThrow({ where: { id } });
    const updated = await this.prisma.holiday.update({
      where: { id },
      data: holidayChanges(input),
    });

    if (existing.isVacation || updated.isVacation) {
      await this.weekDating.recalculateWeeks(updated.yearId);
    }

    return toHoliday(updated);
  }

  async delete(id: number): Promise<void> {
    const holiday = await this.prisma.holiday.findUniqueOrThrow({ where: { id } });
    await this.prisma.holiday.delete({ where: { id } });
    if (holiday.isVacation) {
      await this.weekDating.recalculateWeeks(holiday.yearId);
    }
  }
}
