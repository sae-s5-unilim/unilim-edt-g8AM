import { Injectable } from '@nestjs/common';
import type { Alert, Week, Year } from '@unilim-edt/shared';
import type { createYearSchema } from '@unilim-edt/shared';
import type { z } from 'zod';
import { PrismaService } from '../../prisma/prisma.service';

const DEFAULT_PERIOD_COUNT = { SEMESTER: 6, TRIMESTER: 3 } as const;

const WITH_PERIODS = { periods: { orderBy: { number: 'asc' } } } as const;

type YearRow = {
  id: number;
  name: string;
  periodicity: Year['periodicity'];
  periods: { id: number; number: number }[];
};

const toYear = (y: YearRow): Year => ({
  id: y.id,
  name: y.name,
  periodicity: y.periodicity,
  periods: y.periods.map((p) => ({ id: p.id, number: p.number })),
});

@Injectable()
export class YearsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<Year[]> {
    const years = await this.prisma.year.findMany({
      include: WITH_PERIODS,
      orderBy: { id: 'asc' },
    });
    return years.map(toYear);
  }

  async get(id: number): Promise<Year> {
    return toYear(
      await this.prisma.year.findUniqueOrThrow({ where: { id }, include: WITH_PERIODS }),
    );
  }

  /** Crée l'année avec ses périodes (6 semestres ou 3 trimestres par défaut) et ses semaines. */
  async create(input: z.output<typeof createYearSchema>): Promise<Year> {
    const periodCount = input.periodCount ?? DEFAULT_PERIOD_COUNT[input.periodicity];
    const year = await this.prisma.year.create({
      data: {
        name: input.name,
        periodicity: input.periodicity,
        periods: { create: Array.from({ length: periodCount }, (_, i) => ({ number: i + 1 })) },
        weeks: {
          create: Array.from({ length: input.weekCount }, (_, i) => ({
            number: i + 1,
            name: `S${i + 1}`,
          })),
        },
      },
      include: WITH_PERIODS,
    });
    return toYear(year);
  }

  async weeks(yearId: number): Promise<Week[]> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const weeks = await this.prisma.week.findMany({
      where: { yearId },
      orderBy: { number: 'asc' },
    });
    return weeks.map(({ id, number, name }) => ({ id, yearId, number, name }));
  }

  async week(id: number): Promise<Week> {
    const { yearId, number, name } = await this.prisma.week.findUniqueOrThrow({ where: { id } });
    return { id, yearId, number, name };
  }

  async alerts(yearId: number): Promise<Alert[]> {
    const alerts = await this.prisma.alert.findMany({
      where: { yearId },
      orderBy: { createdAt: 'desc' },
    });
    return alerts.map((a) => ({
      id: a.id,
      yearId: a.yearId,
      message: a.message,
      createdAt: a.createdAt.toISOString(),
    }));
  }
}
