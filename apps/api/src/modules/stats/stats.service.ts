import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  WEEKDAY_LABELS,
  type StatLine,
  type TeacherHoursRow,
  type TeacherService as TeacherServiceHours,
  type YearService,
  type YearServiceQuery,
  type YearStats,
  type YearStatsQuery,
} from '@unilim-edt/shared';
import type { CourseType, Prisma, Weekday } from '../../generated/prisma/client';
import type { CurrentUser } from '../../common/auth/current-user';
import { SERVICE_ADJUSTMENT_SELECT, toServiceAdjustment } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';
import { buildYearService } from './year-service';

const TOP = 10;
const WEEKDAY_ORDER: Weekday[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

/** Minutes -> heures, arrondies au dixième comme dans l'ancienne application. */
const toHours = (minutes: number): number => Math.round((minutes / 60) * 10) / 10;

const byHoursDesc = (a: StatLine, b: StatLine): number => b.totalHours - a.totalHours;

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Statistiques d'une année, calculées sur les cours placés : occupation des salles, charge
   * des enseignants, répartition par type de cours, par jour et par promotion.
   */
  async year(yearId: number, query: YearStatsQuery): Promise<YearStats> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });

    const where: Prisma.TimetableEntryWhereInput = {
      week: { yearId },
      // Une référence reportée ne compte pas : seule sa copie compte
      postponedToId: null,
      ...(query.weekIds === undefined ? {} : { weekId: { in: query.weekIds } }),
      ...(query.promotionId === undefined ? {} : { promotionId: query.promotionId }),
    };

    const entries = await this.prisma.timetableEntry.findMany({
      where,
      select: {
        durationMinutes: true,
        courseType: true,
        weekday: true,
        isEvaluation: true,
        promotion: { select: { name: true } },
        rooms: { select: { room: { select: { name: true } } } },
        teachers: {
          select: {
            teacher: { select: { user: { select: { firstName: true, lastName: true } } } },
          },
        },
      },
    });

    const rooms = new Map<string, number>();
    const teachers = new Map<string, number>();
    const courseTypes = new Map<CourseType, number>();
    const weekdays = new Map<Weekday, number>();
    const promotions = new Map<string, number>();
    const evaluations = new Map<string, number>();

    const add = <K>(map: Map<K, number>, key: K, minutes: number): void => {
      map.set(key, (map.get(key) ?? 0) + minutes);
    };

    for (const entry of entries) {
      const minutes = entry.durationMinutes;
      add(courseTypes, entry.courseType, minutes);
      if (entry.weekday !== null) {
        add(weekdays, entry.weekday, minutes);
      }
      add(promotions, entry.promotion.name, minutes);
      add(evaluations, entry.isEvaluation ? 'Évaluation' : 'Cours', minutes);
      for (const link of entry.rooms) {
        add(rooms, link.room.name, minutes);
      }
      for (const link of entry.teachers) {
        add(teachers, `${link.teacher.user.firstName} ${link.teacher.user.lastName}`, minutes);
      }
    }

    const lines = (map: Map<string, number>): StatLine[] =>
      [...map]
        .map(([label, minutes]) => ({ label, totalHours: toHours(minutes) }))
        .sort(byHoursDesc);

    return {
      rooms: lines(rooms).slice(0, TOP),
      teachers: lines(teachers).slice(0, TOP),
      courseTypes: [...courseTypes]
        .map(([courseType, minutes]) => ({ label: courseType, totalHours: toHours(minutes) }))
        .sort(byHoursDesc),
      // Toujours dans l'ordre de la semaine, pas par volume : c'est une répartition.
      weekdays: WEEKDAY_ORDER.filter((day) => weekdays.has(day)).map((day) => ({
        label: WEEKDAY_LABELS[day],
        totalHours: toHours(weekdays.get(day) ?? 0),
      })),
      promotions: lines(promotions),
      evaluations: lines(evaluations),
    };
  }

  /**
   * Cours placés des semaines demandées, vus du côté des enseignants : une ligne par cours et
   * par enseignant. Le front en fait l'export CSV des heures dues (#71).
   */
  async teacherHours(yearId: number, weekIds: number[]): Promise<TeacherHoursRow[]> {
    const entries = await this.prisma.timetableEntry.findMany({
      // L'export ne compte que les semaines réalisées (#547), même demandées
      where: {
        weekId: { in: weekIds },
        week: { yearId, isCompleted: true },
        postponedToId: null,
      },
      select: {
        durationMinutes: true,
        courseType: true,
        weekday: true,
        week: { select: { id: true, name: true, number: true } },
        teaching: { select: { id: true, title: true, apogeeCode: true } },
        teachers: {
          select: {
            teacher: {
              select: {
                id: true,
                user: { select: { acronym: true, firstName: true, lastName: true } },
              },
            },
          },
        },
      },
      orderBy: [{ weekId: 'asc' }, { weekday: 'asc' }, { startTime: 'asc' }],
    });

    return entries.flatMap((entry) =>
      entry.teachers.map(({ teacher }) => ({
        teacherId: teacher.id,
        acronym: teacher.user.acronym,
        firstName: teacher.user.firstName,
        lastName: teacher.user.lastName,
        weekId: entry.week.id,
        weekNumber: entry.week.number,
        weekName: entry.week.name,
        teachingId: entry.teaching.id,
        teachingTitle: entry.teaching.title,
        apogeeCode: entry.teaching.apogeeCode,
        courseType: entry.courseType,
        weekday: entry.weekday,
        durationMinutes: entry.durationMinutes,
      })),
    );
  }

  /** Heures faites par un enseignant sur son année, par type de cours. */
  async teacherService(teacherId: number): Promise<TeacherServiceHours> {
    const teacher = await this.prisma.teacher.findUniqueOrThrow({
      where: { id: teacherId },
      select: {
        id: true,
        yearId: true,
        user: { select: { acronym: true, firstName: true, lastName: true } },
      },
    });

    const entries = await this.prisma.timetableEntry.findMany({
      where: {
        teachers: { some: { teacherId } },
        week: { yearId: teacher.yearId },
        postponedToId: null,
      },
      select: { courseType: true, durationMinutes: true },
    });

    const byType = new Map<CourseType, number>();
    for (const entry of entries) {
      byType.set(entry.courseType, (byType.get(entry.courseType) ?? 0) + entry.durationMinutes);
    }

    const hours = [...byType]
      .map(([courseType, minutes]) => ({ courseType, totalHours: toHours(minutes) }))
      .sort((a, b) => a.courseType.localeCompare(b.courseType));

    return {
      teacherId: teacher.id,
      acronym: teacher.user.acronym,
      firstName: teacher.user.firstName,
      lastName: teacher.user.lastName,
      hours,
      totalHours: toHours(entries.reduce((total, entry) => total + entry.durationMinutes, 0)),
    };
  }

  /**
   * Service de tous les enseignants d'une année, par ressource et par semaine (page Service).
   * Seuls les cours placés comptent. Un cours sans enseignant à lui prend ceux de son créneau
   * prévisionnel et le remplaçant, comme l'EDT (`timetable-entry.mapper.ts`). Un lecteur (`VIEWER`) ne
   * reçoit que son propre service, et seulement s'il est enseignant de l'année.
   */
  async yearService(
    yearId: number,
    query: YearServiceQuery,
    me: Pick<CurrentUser, 'id' | 'role'>,
  ): Promise<YearService> {
    const year = await this.prisma.year.findUniqueOrThrow({
      where: { id: yearId },
      select: { id: true, weeks: { select: { id: true, number: true, name: true } } },
    });
    let onlyTeacherId: number | undefined;
    if (me.role === 'VIEWER') {
      const self = await this.prisma.teacher.findFirst({
        where: { yearId, userId: me.id },
        select: { id: true },
      });
      if (!self) {
        throw new ForbiddenException(
          'Le service est réservé aux enseignants de l’année, aux responsables et aux administrateurs',
        );
      }
      onlyTeacherId = self.id;
    }
    if (query.teachingId !== undefined) {
      const teaching = await this.prisma.teaching.findFirst({
        where: { id: query.teachingId, yearId },
        select: { id: true },
      });
      if (!teaching) throw new NotFoundException('Ressource introuvable pour cette année');
    }

    const [teachers, entries] = await Promise.all([
      this.prisma.teacher.findMany({
        where: { yearId },
        select: {
          id: true,
          category: { select: { id: true, name: true, dueHours: true } },
          serviceAdjustments: {
            select: SERVICE_ADJUSTMENT_SELECT,
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          },
          user: { select: { acronym: true, firstName: true, lastName: true } },
          teachings: {
            select: {
              courseType: true,
              hours: true,
              teaching: { select: { id: true, title: true, apogeeCode: true } },
            },
          },
        },
      }),
      this.prisma.timetableEntry.findMany({
        where: { week: { yearId }, weekday: { not: null } },
        select: {
          weekId: true,
          courseType: true,
          durationMinutes: true,
          teaching: { select: { id: true, title: true, apogeeCode: true } },
          promotion: { select: { name: true } },
          teachers: { select: { teacherId: true } },
          slot: {
            select: { substituteTeacherId: true, teachers: { select: { teacherId: true } } },
          },
        },
      }),
    ]);

    return buildYearService({
      yearId: year.id,
      weeks: year.weeks,
      teachingId: query.teachingId,
      onlyTeacherId,
      teachers: teachers.map((teacher) => ({
        id: teacher.id,
        acronym: teacher.user.acronym,
        firstName: teacher.user.firstName,
        lastName: teacher.user.lastName,
        category:
          teacher.category === null
            ? null
            : {
                id: teacher.category.id,
                name: teacher.category.name,
                dueHours:
                  teacher.category.dueHours === null ? null : teacher.category.dueHours.toNumber(),
              },
        adjustments: teacher.serviceAdjustments.map(toServiceAdjustment),
        planned: teacher.teachings.map((link) => ({
          teachingId: link.teaching.id,
          title: link.teaching.title,
          apogeeCode: link.teaching.apogeeCode,
          courseType: link.courseType,
          hours: link.hours === null ? null : Number(link.hours),
        })),
      })),
      entries: entries.map((entry) => {
        const own = entry.teachers.map((link) => link.teacherId);
        const fromSlot = [
          ...(entry.slot?.teachers.map((link) => link.teacherId) ?? []),
          ...(entry.slot?.substituteTeacherId == null ? [] : [entry.slot.substituteTeacherId]),
        ];
        return {
          weekId: entry.weekId,
          teachingId: entry.teaching.id,
          title: entry.teaching.title,
          apogeeCode: entry.teaching.apogeeCode,
          promotion: entry.promotion.name,
          courseType: entry.courseType,
          durationMinutes: entry.durationMinutes,
          teacherIds: [...new Set(own.length > 0 ? own : fromSlot)],
        };
      }),
    });
  }
}
