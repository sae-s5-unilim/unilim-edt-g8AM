import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { dureeReservee, type CreateTimetableEntry } from '@unilim-edt/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  audienceOf,
  toMinutes,
  type EntryAudience,
  type PlacedEntry,
  type PlacementContext,
  type PlacementOverrides,
  type PlacementTarget,
} from './placement-rules';

type ContextTeacher = PlacementContext['teachers'][number];

/** Enseignants d'un cours : les siens, ou à défaut ceux de son créneau et le remplaçant. */
function teachersOf<Teacher>(entry: {
  teachers: Array<{ teacher: Teacher }>;
  slot: { teachers: Array<{ teacher: Teacher }>; substituteTeacher: Teacher | null } | null;
}): Teacher[] {
  if (entry.teachers.length > 0) {
    return entry.teachers.map((link) => link.teacher);
  }
  return [
    ...(entry.slot?.teachers.map((link) => link.teacher) ?? []),
    ...(entry.slot?.substituteTeacher ? [entry.slot.substituteTeacher] : []),
  ];
}

/** Nom d'un compte, tel que les messages de refus l'écrivent. */
interface NamedUser {
  user: { firstName: string; lastName: string };
}

/** Un enseignant d'un cours déjà posé, avec son nom pour nommer le cours dans un refus. */
interface TeacherLink {
  teacherId: number;
  teacher?: NamedUser | null;
}

/** Enseignants d'un cours déjà posé, même règle que `teachersOf`. */
export function placedTeachersOf(row: {
  teachers: TeacherLink[];
  slot: {
    teachers: TeacherLink[];
    substituteTeacherId: number | null;
    substituteTeacher?: NamedUser | null;
  } | null;
}): TeacherLink[] {
  if (row.teachers.length > 0) {
    return row.teachers;
  }
  return [
    ...(row.slot?.teachers ?? []),
    ...(row.slot?.substituteTeacherId
      ? [{ teacherId: row.slot.substituteTeacherId, teacher: row.slot.substituteTeacher }]
      : []),
  ];
}

/** Nom d'un enseignant, pour l'écrire dans un refus de placement. */
export const NAME_SELECT = { user: { select: { firstName: true, lastName: true } } } as const;

export const fullName = ({ user }: NamedUser): string => `${user.firstName} ${user.lastName}`;

const toContextTeacher = (teacher: { id: number } & NamedUser): ContextTeacher => ({
  id: teacher.id,
  name: fullName(teacher),
});

/**
 * Charge ce qu'il faut pour juger un placement (`PlacementContext`) : le cours visé, les autres
 * cours posés de la semaine, les indisponibilités, les jours fériés et la pause déjeuner.
 */
@Injectable()
export class PlacementContextService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Charge le cours visé, les autres cours posés de la semaine et les indisponibilités utiles.
   * `overrides` remplace la durée, les enseignants ou les salles enregistrés par ceux d'une
   * modification pas encore enregistrée.
   */
  async forEntry(
    db: Prisma.TransactionClient,
    weekId: number,
    timetableId: number,
    overrides: PlacementOverrides = {},
  ): Promise<PlacementContext> {
    const targetEntry = await db.timetableEntry.findUnique({
      where: { id: timetableId },
      include: {
        teachers: {
          select: { teacher: { select: { id: true, ...NAME_SELECT } } },
        },
        rooms: { select: { room: { select: { id: true, name: true } } } },
        subgroup: { select: { groupId: true } },
        teaching: { select: { yearId: true } },
        slot: {
          select: {
            teachers: {
              select: { teacher: { select: { id: true, ...NAME_SELECT } } },
            },
            substituteTeacher: { select: { id: true, ...NAME_SELECT } },
          },
        },
      },
    });

    if (!targetEntry) {
      throw new NotFoundException('Créneau introuvable');
    }

    if (targetEntry.weekId !== weekId) {
      throw new BadRequestException('Le créneau n’appartient pas à la semaine indiquée.');
    }

    // Nouveaux enseignants et salles s'ils sont fournis, sinon ceux du cours
    const teachers =
      overrides.teacherIds !== undefined
        ? await this.findTeachers(overrides.teacherIds)
        : teachersOf(targetEntry).map(toContextTeacher);
    const rooms =
      overrides.roomIds !== undefined
        ? await this.findRooms(overrides.roomIds)
        : targetEntry.rooms.map((link) => link.room);

    return this.build(
      db,
      weekId,
      {
        audience: overrides.audience ?? audienceOf(targetEntry),
        yearId: targetEntry.teaching.yearId,
        teachers,
        rooms,
        duration: overrides.durationMinutes ?? targetEntry.durationMinutes,
        isEvaluation: overrides.isEvaluation ?? targetEntry.isEvaluation,
        isExtraTimeIncluded: overrides.isExtraTimeIncluded ?? targetEntry.isExtraTimeIncluded,
        extraTimeMinutes:
          overrides.extraTimeMinutes === undefined
            ? targetEntry.extraTimeMinutes
            : overrides.extraTimeMinutes,
      },
      timetableId,
    );
  }

  /** Description d'un cours pas encore créé, tirée du corps de la requête. */
  async newEntryTarget(
    input: CreateTimetableEntry,
    audience: EntryAudience,
  ): Promise<PlacementTarget> {
    const teaching = await this.prisma.teaching.findUniqueOrThrow({
      where: { id: input.teachingId },
      select: { yearId: true },
    });

    return {
      audience,
      yearId: teaching.yearId,
      teachers: await this.findTeachers(input.teacherIds),
      rooms: await this.findRooms(input.roomIds),
      duration: input.durationMinutes,
      isEvaluation: input.isEvaluation,
      isExtraTimeIncluded: input.isExtraTimeIncluded,
      extraTimeMinutes: input.extraTimeMinutes,
    };
  }

  /**
   * Complète la description d'un cours avec les autres cours posés de la semaine et les
   * indisponibilités utiles. `excludedId` écarte le cours lui-même quand il est déjà enregistré.
   */
  async build(
    db: Prisma.TransactionClient,
    weekId: number,
    target: PlacementTarget,
    excludedId?: number,
  ): Promise<PlacementContext> {
    const { teachers, rooms, isEvaluation, isExtraTimeIncluded, extraTimeMinutes } = target;
    const weekEntries = await this.placedEntries(db, weekId, excludedId);
    const teacherAvailabilities = await this.teacherAvailabilities(
      db,
      weekId,
      teachers.map((teacher) => teacher.id),
    );
    const roomAvailabilities = await this.roomAvailabilities(
      db,
      weekId,
      target.yearId,
      rooms.map((room) => room.id),
    );
    const { weekStartDate, holidays } = await this.weekHolidays(weekId, target.yearId);

    // Pause déjeuner de l'année (#232)
    const year = await this.prisma.year.findUniqueOrThrow({
      where: { id: target.yearId },
      select: { lunchStartTime: true, lunchEndTime: true, lunchMinutes: true },
    });

    return {
      audience: target.audience,
      teachers,
      rooms,
      duration: target.duration,
      lunch: { start: toMinutes(year.lunchStartTime), end: toMinutes(year.lunchEndTime) },
      lunchMinutes: year.lunchMinutes,
      isEvaluation,
      isExtraTimeIncluded,
      extraTimeMinutes,
      weekEntries,
      teacherAvailabilities,
      roomAvailabilities,
      weekStartDate,
      holidays,
    };
  }

  /** Enseignants envoyés dans une modification, avec leur nom pour les messages. */
  async findTeachers(ids: number[]): Promise<PlacementContext['teachers']> {
    const rows = await this.prisma.teacher.findMany({
      where: { id: { in: ids } },
      select: { id: true, ...NAME_SELECT },
    });
    // findMany ignore un identifiant inconnu : sans ce contrôle, l'enregistrement échouerait plus loin
    if (rows.length !== new Set(ids).size) {
      throw new NotFoundException('Enseignant introuvable');
    }
    return rows.map(toContextTeacher);
  }

  /** Salles envoyées dans une modification, avec leur nom pour les messages. */
  async findRooms(ids: number[]): Promise<PlacementContext['rooms']> {
    const rows = await this.prisma.room.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    if (rows.length !== new Set(ids).size) {
      throw new NotFoundException('Salle introuvable');
    }
    return rows;
  }

  /** Les autres cours posés de la semaine, heures en minutes. */
  private async placedEntries(
    db: Prisma.TransactionClient,
    weekId: number,
    excludedId: number | undefined,
  ): Promise<PlacedEntry[]> {
    const rows = await db.timetableEntry.findMany({
      where: {
        weekId,
        ...(excludedId !== undefined ? { id: { not: excludedId } } : {}),
        weekday: { not: null },
        startTime: { not: null },
      },
      include: {
        teachers: { select: { teacherId: true, teacher: { select: NAME_SELECT } } },
        rooms: { select: { roomId: true } },
        teaching: { select: { title: true } },
        promotion: { select: { name: true } },
        group: { select: { name: true } },
        subgroup: { select: { groupId: true, name: true } },
        slot: {
          select: {
            teachers: { select: { teacherId: true, teacher: { select: NAME_SELECT } } },
            substituteTeacherId: true,
            substituteTeacher: { select: NAME_SELECT },
          },
        },
      },
    });

    return rows.flatMap((row) => {
      // Toujours renseignés grâce au filtre de la requête, mais Prisma ne le sait pas
      if (row.weekday === null || row.startTime === null) {
        return [];
      }
      const start = toMinutes(row.startTime);
      const teachers = placedTeachersOf(row);
      return [
        {
          weekday: row.weekday,
          start,
          // Une évaluation occupe son créneau jusqu'à la fin du tiers temps, pas seulement la
          // durée des étudiants sans aménagement : les cours suivants ne peuvent pas
          // commencer avant.
          end: start + dureeReservee(row.durationMinutes, row),
          audience: audienceOf(row),
          teacherIds: teachers.map((link) => link.teacherId),
          roomIds: row.rooms.map((link) => link.roomId),
          // Les tests unitaires simulent des cours sans tous ces champs : valeurs par défaut.
          label: {
            title: row.teaching?.title ?? 'un cours',
            courseType: row.courseType,
            audienceName: row.subgroup?.name ?? row.group?.name ?? row.promotion?.name ?? '',
            teachers: teachers.flatMap((link) => (link.teacher ? [fullName(link.teacher)] : [])),
            end: start + row.durationMinutes,
          },
        },
      ];
    });
  }

  private async teacherAvailabilities(
    db: Prisma.TransactionClient,
    weekId: number,
    teacherIds: number[],
  ): Promise<PlacementContext['teacherAvailabilities']> {
    if (teacherIds.length === 0) {
      return [];
    }
    return db.teacherAvailability.findMany({
      where: { teacherId: { in: teacherIds }, OR: [{ weekId: null }, { weekId }] },
    });
  }

  private async roomAvailabilities(
    db: Prisma.TransactionClient,
    weekId: number,
    yearId: number,
    roomIds: number[],
  ): Promise<PlacementContext['roomAvailabilities']> {
    if (roomIds.length === 0) {
      return [];
    }
    return db.roomAvailability.findMany({
      where: { roomId: { in: roomIds }, yearId, OR: [{ weekId: null }, { weekId }] },
    });
  }

  /** Début de la semaine et jours fériés actifs qui la touchent. */
  private async weekHolidays(
    weekId: number,
    yearId: number,
  ): Promise<Pick<PlacementContext, 'weekStartDate' | 'holidays'>> {
    const week = await this.prisma.week.findUnique({
      where: { id: weekId },
      select: { startDate: true, endDate: true },
    });
    if (!week?.startDate || !yearId) {
      return { weekStartDate: week?.startDate ?? null, holidays: [] };
    }
    const holidays = await this.prisma.holiday.findMany({
      where: {
        yearId,
        isActive: true,
        startDate: { lte: week.endDate ?? week.startDate },
        endDate: { gte: week.startDate },
      },
      select: { name: true, startDate: true, endDate: true, isActive: true },
    });
    return { weekStartDate: week.startDate, holidays };
  }
}
