import { Injectable } from '@nestjs/common';
import {
  WEEKDAY_LABELS,
  type StatLine,
  type TeacherHoursRow,
  type TeacherService as TeacherServiceHours,
  type YearStats,
  type YearStatsQuery,
} from '@unilim-edt/shared';
import type { CourseType, Prisma, Weekday } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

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
      where: { weekId: { in: weekIds }, week: { yearId } },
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
      where: { teachers: { some: { teacherId } }, week: { yearId: teacher.yearId } },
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
}
