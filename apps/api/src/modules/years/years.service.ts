import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable, Optional } from '@nestjs/common';
import type { Alert, UpdateWeek, UpdateYear, Week, Year } from '@unilim-edt/shared';
import type { createYearSchema } from '@unilim-edt/shared';
import type { z } from 'zod';
import { fromTimeOfDay, toTimeOfDay } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';
import { HolidaysSyncService } from '../holidays/holidays-sync.service';
import { WeekDatingService } from '../holidays/week-dating.service';

const DEFAULT_PERIOD_COUNT = { SEMESTER: 6, TRIMESTER: 3 } as const;

const WITH_PERIODS = { periods: { orderBy: { number: 'asc' } } } as const;

const yearNameCollator = new Intl.Collator('fr', { numeric: true });

/**
 * Ordre des années : par date de rentrée, puis par nom (nombres comparés comme des nombres), puis
 * par identifiant. Une année sans date de rentrée, en général encore en préparation, vient après
 * celles qui en ont une.
 */
const compareYears = (
  a: { id: number; name: string; startDate?: Date | null },
  b: { id: number; name: string; startDate?: Date | null },
): number => {
  const aTime = a.startDate?.getTime() ?? Number.POSITIVE_INFINITY;
  const bTime = b.startDate?.getTime() ?? Number.POSITIVE_INFINITY;
  if (aTime !== bTime) return aTime < bTime ? -1 : 1;
  return yearNameCollator.compare(a.name, b.name) || a.id - b.id;
};

type YearRow = {
  id: number;
  name: string;
  periodicity: Year['periodicity'];
  startDate?: Date | null;
  schoolZone?: string | null;
  lunchStartTime: Date;
  lunchEndTime: Date;
  lunchMinutes: number;
  periods: { id: number; number: number }[];
};

const toYear = (y: YearRow): Year => ({
  id: y.id,
  name: y.name,
  periodicity: y.periodicity,
  startDate: y.startDate ? y.startDate.toISOString().slice(0, 10) : null,
  schoolZone: y.schoolZone ?? 'Zone A',
  lunchStartTime: toTimeOfDay(y.lunchStartTime),
  lunchEndTime: toTimeOfDay(y.lunchEndTime),
  lunchMinutes: y.lunchMinutes,
  periods: y.periods.map((p) => ({ id: p.id, number: p.number })),
});

@Injectable()
export class YearsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly holidaysSync?: HolidaysSyncService,
    @Optional() private readonly weekDating?: WeekDatingService,
  ) {}

  /**
   * Années de la plus ancienne à la plus récente (`compareYears`) et non dans leur ordre de
   * création : le sélecteur du front passe de l'une à la suivante dans cet ordre.
   */
  async list(): Promise<Year[]> {
    const years = await this.prisma.year.findMany({
      include: WITH_PERIODS,
      orderBy: { id: 'asc' },
    });
    return years.sort(compareYears).map(toYear);
  }

  async get(id: number): Promise<Year> {
    return toYear(
      await this.prisma.year.findUniqueOrThrow({ where: { id }, include: WITH_PERIODS }),
    );
  }

  /** Crée l'année avec ses périodes (6 semestres ou 3 trimestres par défaut) et ses semaines. */
  async create(input: z.output<typeof createYearSchema>): Promise<Year> {
    const existing = await this.prisma.year.findFirst({
      where: { name: input.name, periodicity: input.periodicity },
    });
    if (existing) {
      throw new ConflictException(
        `Une année portant le nom « ${input.name} » existe déjà pour cette périodicité. Veuillez choisir un autre nom d'année (ex: 2025-2026).`,
      );
    }

    const periodCount = input.periodCount ?? DEFAULT_PERIOD_COUNT[input.periodicity];
    const startDate = input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null;
    const year = await this.prisma.year.create({
      data: {
        name: input.name,
        periodicity: input.periodicity,
        startDate,
        schoolZone: input.schoolZone ?? 'Zone A',
        lunchStartTime: fromTimeOfDay(input.lunchStartTime),
        lunchEndTime: fromTimeOfDay(input.lunchEndTime),
        lunchMinutes: input.lunchMinutes,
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

    if (startDate && input.weekCount > 0 && this.holidaysSync) {
      try {
        await this.holidaysSync.syncOfficialHolidays(year.id);
      } catch (err) {
        // En cas d'impossibilité de joindre l'API lors de la création de l'année,
        // on ne bloque pas la création de l'année : l'utilisateur pourra lancer
        // la synchronisation depuis la page /configurations/jours-feries.
        console.warn(
          `Impossible de synchroniser les jours fériés à la création de l'année ${year.id}:`,
          err,
        );
      }
    }

    return toYear(year);
  }

  /**
   * Met à jour le nom, la date de rentrée, la zone scolaire ou la pause déjeuner de l'année. Les
   * cours déjà placés ne sont pas déplacés quand la pause change (#232) : ceux qui la chevauchent
   * seront refusés à leur prochaine modification, et la génération suivante l'appliquera.
   */
  async update(id: number, input: UpdateYear): Promise<Year> {
    const data: {
      name?: string;
      startDate?: Date | null;
      schoolZone?: string | null;
      lunchStartTime?: Date;
      lunchEndTime?: Date;
      lunchMinutes?: number;
    } = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.startDate !== undefined) {
      data.startDate = input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null;
    }
    if (input.schoolZone !== undefined) {
      data.schoolZone = input.schoolZone;
    }
    if (input.lunchStartTime !== undefined)
      data.lunchStartTime = fromTimeOfDay(input.lunchStartTime);
    if (input.lunchEndTime !== undefined) data.lunchEndTime = fromTimeOfDay(input.lunchEndTime);
    if (input.lunchMinutes !== undefined) data.lunchMinutes = input.lunchMinutes;
    const year = await this.prisma.year.update({
      where: { id },
      data,
      include: WITH_PERIODS,
    });

    if (input.startDate !== undefined && this.weekDating) {
      await this.weekDating.recalculateWeeks(id);
    }

    return toYear(year);
  }

  /**
   * Duplique une année : périodes, semaines, promotions (groupes, sous-groupes, périodes suivies),
   * enseignants (catégorie comprise) et leurs indisponibilités, indisponibilités des salles,
   * enseignements (enseignants, salles), créneaux prévisionnels et alertes. Les cours placés dans
   * l'emploi du temps ne sont pas copiés (il se regénère à partir des créneaux), ni les ajustements
   * d'heures dues, propres à une année. Tout est fait dans une seule transaction : en cas d'erreur,
   * aucune année n'est créée.
   */
  async clone(
    sourceId: number,
    name: string,
    startDate?: string | null,
    schoolZone?: string | null,
  ): Promise<Year> {
    const source = await this.prisma.year.findUniqueOrThrow({
      where: { id: sourceId },
      include: {
        periods: true,
        weeks: true,
        holidays: true,
        promotions: {
          include: { periods: true, groups: { include: { subgroups: true } } },
        },
        teachers: { include: { availabilities: true } },
        teachings: { include: { teachers: true, rooms: true } },
        alerts: true,
        roomAvailabilities: true,
      },
    });

    const existing = await this.prisma.year.findFirst({
      where: { name, periodicity: source.periodicity },
    });
    if (existing) {
      throw new ConflictException(
        `Une année portant le nom « ${name} » existe déjà pour cette périodicité. Veuillez choisir un autre nom d'année (ex: 2025-2026).`,
      );
    }
    const slots = await this.prisma.slot.findMany({
      where: { teaching: { yearId: sourceId } },
      include: { teachers: true },
    });

    const effectiveStartDate =
      startDate !== undefined
        ? startDate
          ? new Date(`${startDate}T00:00:00.000Z`)
          : null
        : source.startDate;
    const effectiveSchoolZone =
      schoolZone !== undefined && schoolZone !== null ? schoolZone : source.schoolZone;

    const created = await this.prisma.$transaction(
      async (tx) => {
        const year = await tx.year.create({
          data: {
            name,
            periodicity: source.periodicity,
            startDate: effectiveStartDate,
            schoolZone: effectiveSchoolZone,
            lunchStartTime: source.lunchStartTime,
            lunchEndTime: source.lunchEndTime,
            lunchMinutes: source.lunchMinutes,
          },
        });
        // Tout ce qui est copié appartient à l'année source : l'identifiant d'origine a toujours
        // son équivalent dans la nouvelle année.
        const newId = (map: Map<number, number>, id: number): number => {
          const mapped = map.get(id);
          if (mapped === undefined) throw new Error(`Identifiant ${id} absent de la copie`);
          return mapped;
        };

        const periodMap = new Map<number, number>();
        for (const p of source.periods) {
          const row = await tx.period.create({ data: { yearId: year.id, number: p.number } });
          periodMap.set(p.id, row.id);
        }

        const weekMap = new Map<number, number>();
        for (const w of source.weeks) {
          const row = await tx.week.create({
            data: {
              yearId: year.id,
              number: w.number,
              name: w.name,
              startDate: w.startDate,
              endDate: w.endDate,
            },
          });
          weekMap.set(w.id, row.id);
        }

        for (const h of source.holidays) {
          await tx.holiday.create({
            data: {
              yearId: year.id,
              name: h.name,
              startDate: h.startDate,
              endDate: h.endDate,
              isVacation: h.isVacation,
              isActive: h.isActive,
            },
          });
        }

        const promotionMap = new Map<number, number>();
        const groupMap = new Map<number, number>();
        const subgroupMap = new Map<number, number>();
        for (const promotion of source.promotions) {
          const newPromotion = await tx.promotion.create({
            data: {
              yearId: year.id,
              name: promotion.name,
              periods: {
                create: promotion.periods.map((pp) => ({
                  periodId: newId(periodMap, pp.periodId),
                })),
              },
            },
          });
          promotionMap.set(promotion.id, newPromotion.id);
          for (const group of promotion.groups) {
            const newGroup = await tx.group.create({
              data: { promotionId: newPromotion.id, name: group.name, archived: group.archived },
            });
            groupMap.set(group.id, newGroup.id);
            for (const subgroup of group.subgroups) {
              const newSubgroup = await tx.subgroup.create({
                data: {
                  groupId: newGroup.id,
                  name: subgroup.name,
                  studentsCount: subgroup.studentsCount,
                  archived: subgroup.archived,
                },
              });
              subgroupMap.set(subgroup.id, newSubgroup.id);
            }
          }
        }

        // Une règle sans semaine (`weekId` nul) vaut pour toute l'année : elle reste sans semaine.
        const mapOptional = (map: Map<number, number>, id: number | null): number | null =>
          id === null ? null : newId(map, id);
        const mapWeek = (weekId: number | null): number | null => mapOptional(weekMap, weekId);

        const seriesMap = new Map<string, string>();
        const mapSeries = (oldSeriesId: string | null): string | null => {
          if (!oldSeriesId) return null;
          let mapped = seriesMap.get(oldSeriesId);
          if (!mapped) {
            mapped = randomUUID();
            seriesMap.set(oldSeriesId, mapped);
          }
          return mapped;
        };

        const teacherMap = new Map<number, number>();
        for (const teacher of source.teachers) {
          const newTeacher = await tx.teacher.create({
            data: {
              userId: teacher.userId,
              yearId: year.id,
              categoryId: teacher.categoryId,
              availabilities: {
                create: teacher.availabilities.map((a) => ({
                  weekId: mapWeek(a.weekId),
                  recurrent: a.recurrent,
                  seriesId: mapSeries(a.seriesId),
                  kind: a.kind,
                  nature: a.nature,
                  weekday: a.weekday,
                  startTime: a.startTime,
                  endTime: a.endTime,
                  reason: a.reason,
                })),
              },
            },
          });
          teacherMap.set(teacher.id, newTeacher.id);
        }

        await tx.roomAvailability.createMany({
          data: source.roomAvailabilities.map((a) => ({
            roomId: a.roomId,
            yearId: year.id,
            weekId: mapWeek(a.weekId),
            recurrent: a.recurrent,
            seriesId: mapSeries(a.seriesId),
            kind: a.kind,
            nature: a.nature,
            weekday: a.weekday,
            startTime: a.startTime,
            endTime: a.endTime,
            reason: a.reason,
          })),
        });

        const teachingMap = new Map<number, number>();
        for (const teaching of source.teachings) {
          const newTeaching = await tx.teaching.create({
            data: {
              yearId: year.id,
              periodId: mapOptional(periodMap, teaching.periodId),
              promotionId: mapOptional(promotionMap, teaching.promotionId),
              title: teaching.title,
              apogeeCode: teaching.apogeeCode,
              cmHoursInitial: teaching.cmHoursInitial,
              cmHoursContinued: teaching.cmHoursContinued,
              tdHoursInitial: teaching.tdHoursInitial,
              tdHoursContinued: teaching.tdHoursContinued,
              tpHoursInitial: teaching.tpHoursInitial,
              tpHoursContinued: teaching.tpHoursContinued,
              cmRoomsCount: teaching.cmRoomsCount,
              tdRoomsCount: teaching.tdRoomsCount,
              tpRoomsCount: teaching.tpRoomsCount,
              saeRoomsCount: teaching.saeRoomsCount,
              cmRequiresComputers: teaching.cmRequiresComputers,
              tdRequiresComputers: teaching.tdRequiresComputers,
              tpRequiresComputers: teaching.tpRequiresComputers,
              allowsAutonomy: teaching.allowsAutonomy,
              teachers: {
                create: teaching.teachers.map((t) => ({
                  teacherId: newId(teacherMap, t.teacherId),
                  courseType: t.courseType,
                  hours: t.hours,
                })),
              },
              rooms: {
                create: teaching.rooms.map((r) => ({ roomId: r.roomId, courseType: r.courseType })),
              },
            },
          });
          teachingMap.set(teaching.id, newTeaching.id);
        }

        for (const slot of slots) {
          await tx.slot.create({
            data: {
              weekId: newId(weekMap, slot.weekId),
              teachingId: newId(teachingMap, slot.teachingId),
              courseType: slot.courseType,
              durationMinutes: slot.durationMinutes,
              promotionId: mapOptional(promotionMap, slot.promotionId),
              groupId: mapOptional(groupMap, slot.groupId),
              subgroupId: mapOptional(subgroupMap, slot.subgroupId),
              substituteTeacherId: mapOptional(teacherMap, slot.substituteTeacherId),
              isNeutralized: slot.isNeutralized,
              isEvaluation: slot.isEvaluation,
              isExtraTimeIncluded: slot.isExtraTimeIncluded,
              extraTimeMinutes: slot.extraTimeMinutes,
              isReplaced: slot.isReplaced,
              isAutonomous: slot.isAutonomous,
              teachers: {
                create: slot.teachers.map((t) => ({ teacherId: newId(teacherMap, t.teacherId) })),
              },
            },
          });
        }

        await tx.alert.createMany({
          data: source.alerts.map((a) => ({ yearId: year.id, message: a.message })),
        });

        return tx.year.findUniqueOrThrow({ where: { id: year.id }, include: WITH_PERIODS });
      },
      { timeout: 120_000 },
    );

    if (effectiveStartDate && this.holidaysSync) {
      try {
        await this.holidaysSync.syncOfficialHolidays(created.id, effectiveSchoolZone ?? undefined);
      } catch (err) {
        console.warn(
          `Impossible de synchroniser les jours fériés à la duplication de l'année ${created.id}:`,
          err,
        );
      }
    }

    return toYear(created);
  }

  async weeks(yearId: number): Promise<Week[]> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const weeks = await this.prisma.week.findMany({
      where: { yearId },
      orderBy: { number: 'asc' },
    });
    return weeks.map(({ id, number, name, startDate, endDate, isCompleted }) => ({
      id,
      yearId,
      number,
      name,
      startDate: startDate ? startDate.toISOString().slice(0, 10) : null,
      endDate: endDate ? endDate.toISOString().slice(0, 10) : null,
      isCompleted,
    }));
  }

  async week(id: number): Promise<Week> {
    const { yearId, number, name, startDate, endDate, isCompleted } =
      await this.prisma.week.findUniqueOrThrow({ where: { id } });
    return {
      id,
      yearId,
      number,
      name,
      startDate: startDate ? startDate.toISOString().slice(0, 10) : null,
      endDate: endDate ? endDate.toISOString().slice(0, 10) : null,
      isCompleted,
    };
  }

  /** Marque une semaine comme réalisée, ou la rouvre : se bascule à volonté. */
  async setWeekCompleted(id: number, input: UpdateWeek): Promise<Week> {
    await this.prisma.week.update({ where: { id }, data: { isCompleted: input.isCompleted } });
    return this.week(id);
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

  async applyRecurringRulesToWeek(weekId: number, yearId: number): Promise<void> {
    return applyRecurringRulesToWeek(this.prisma, weekId, yearId);
  }
}

/**
 * Applique toutes les règles récurrentes actives (salles et enseignants) à une nouvelle semaine ajoutée à une année.
 */
export async function applyRecurringRulesToWeek(
  prisma: Pick<PrismaService, 'roomAvailability' | 'teacherAvailability'>,
  weekId: number,
  yearId: number,
): Promise<void> {
  // Salles : trouver les séries récurrentes pour cette année
  const roomSeries = await prisma.roomAvailability.findMany({
    where: { yearId, recurrent: true, seriesId: { not: null } },
    distinct: ['seriesId'],
  });

  for (const series of roomSeries) {
    if (!series.seriesId) continue;
    const exists = await prisma.roomAvailability.findFirst({
      where: { roomId: series.roomId, yearId, weekId, seriesId: series.seriesId },
    });
    if (!exists) {
      await prisma.roomAvailability.create({
        data: {
          roomId: series.roomId,
          yearId,
          weekId,
          recurrent: true,
          seriesId: series.seriesId,
          kind: series.kind,
          nature: series.nature,
          weekday: series.weekday,
          startTime: series.startTime,
          endTime: series.endTime,
          reason: series.reason,
        },
      });
    }
  }

  // Enseignants : trouver les séries récurrentes pour les enseignants de cette année
  const teacherSeries = await prisma.teacherAvailability.findMany({
    where: { teacher: { yearId }, recurrent: true, seriesId: { not: null } },
    distinct: ['seriesId'],
  });

  for (const series of teacherSeries) {
    if (!series.seriesId) continue;
    const exists = await prisma.teacherAvailability.findFirst({
      where: { teacherId: series.teacherId, weekId, seriesId: series.seriesId },
    });
    if (!exists) {
      await prisma.teacherAvailability.create({
        data: {
          teacherId: series.teacherId,
          weekId,
          recurrent: true,
          seriesId: series.seriesId,
          kind: series.kind,
          nature: series.nature,
          weekday: series.weekday,
          startTime: series.startTime,
          endTime: series.endTime,
          reason: series.reason,
        },
      });
    }
  }
}
