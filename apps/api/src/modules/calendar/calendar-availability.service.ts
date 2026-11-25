import { Injectable } from '@nestjs/common';
import type {
  AvailabilityConflicts,
  AvailableTeacher,
  CheckAvailability,
} from '@unilim-edt/shared';
import { fromTimeOfDay } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';

/** Heure stockée en `time` : Prisma la rend au 1er janvier 1970 en UTC, d'où les `getUTC…`. */
const toMinutes = (value: Date): number => value.getUTCHours() * 60 + value.getUTCMinutes();

/**
 * Ce qui aide à choisir qui mettre sur un créneau prévisionnel : les enseignants de la semaine et
 * ce qu'ils ont déjà, et les enseignants et salles déjà pris sur un horaire.
 */
@Injectable()
export class CalendarAvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Enseignants d'une année, avec ce qu'ils ont déjà cette semaine et leur disponibilité
   * déclarée. Sert à choisir qui mettre sur un créneau.
   */
  async availableTeachers(weekId: number, teachingId?: number): Promise<AvailableTeacher[]> {
    const week = await this.prisma.week.findUniqueOrThrow({
      where: { id: weekId },
      select: { id: true, yearId: true },
    });

    const teachers = await this.prisma.teacher.findMany({
      where: {
        yearId: week.yearId,
        ...(teachingId === undefined ? {} : { teachings: { some: { teachingId } } }),
      },
      select: {
        id: true,
        user: { select: { acronym: true, firstName: true, lastName: true } },
        slots: {
          where: { slot: { weekId } },
          select: { slot: { select: { durationMinutes: true } } },
        },
        availabilities: {
          where: { OR: [{ weekId: null }, { weekId }] },
          select: { kind: true },
        },
      },
      orderBy: { user: { lastName: 'asc' } },
    });

    return teachers.map((teacher) => ({
      id: teacher.id,
      acronym: teacher.user.acronym,
      firstName: teacher.user.firstName,
      lastName: teacher.user.lastName,
      plannedHours:
        teacher.slots.reduce((total, link) => total + link.slot.durationMinutes, 0) / 60,
      // Indisponible seulement si toutes ses règles de la semaine sont des indisponibilités.
      available:
        teacher.availabilities.length === 0 ||
        teacher.availabilities.some((rule) => rule.kind === 'AVAILABLE'),
    }));
  }

  /**
   * Qui est déjà pris sur un horaire donné (#169).
   *
   * Le formulaire d'un cours appelle cette route à chaque changement d'enseignant, de salle ou de
   * durée. Elle sert à deux choses : nommer les conflits parmi les choix faits, et signaler tous
   * les occupés de l'horaire pour griser les listes déroulantes.
   *
   * C'est un avertissement, pas un refus : la base accepte volontairement deux cours au même
   * moment, et l'enregistrement reste possible.
   */
  async checkAvailability(input: CheckAvailability): Promise<AvailabilityConflicts> {
    const start = fromTimeOfDay(input.startTime);
    const end = fromTimeOfDay(input.endTime);

    // Les cours du même jour qui débordent sur l'horaire visé. Le chevauchement se calcule en base
    // : un cours gêne s'il commence avant la fin demandée et finit après le début demandé.
    const overlapping = await this.prisma.timetableEntry.findMany({
      where: {
        weekId: input.weekId,
        weekday: input.weekday,
        startTime: { not: null, lt: end },
        ...(input.excludeTimetableEntryId == null
          ? {}
          : { id: { not: input.excludeTimetableEntryId } }),
      },
      select: {
        startTime: true,
        durationMinutes: true,
        rooms: { select: { room: { select: { id: true, name: true } } } },
        teachers: {
          select: {
            teacher: {
              select: { id: true, user: { select: { firstName: true, lastName: true } } },
            },
          },
        },
      },
    });

    // La fin d'un cours ne s'exprime pas en SQL (heure de début + durée), le filtre se termine ici.
    // Un cours qui finit pile au début demandé ne gêne pas.
    const startMinutes = toMinutes(start);
    const conflicts = overlapping.filter(
      (entry) =>
        entry.startTime !== null &&
        toMinutes(entry.startTime) + entry.durationMinutes > startMinutes,
    );

    const wantedTeachers = new Set(input.teacherIds);
    const wantedRooms = new Set(input.roomIds);
    const busyTeachers = new Map<number, string>();
    const busyRooms = new Map<number, string>();
    const allBusyTeacherIds = new Set<number>();
    const allBusyRoomIds = new Set<number>();

    for (const entry of conflicts) {
      for (const { teacher } of entry.teachers) {
        allBusyTeacherIds.add(teacher.id);
        if (wantedTeachers.has(teacher.id)) {
          busyTeachers.set(teacher.id, `${teacher.user.lastName} ${teacher.user.firstName}`);
        }
      }
      for (const { room } of entry.rooms) {
        allBusyRoomIds.add(room.id);
        if (wantedRooms.has(room.id)) {
          busyRooms.set(room.id, room.name);
        }
      }
    }

    return {
      busyTeachers: [...busyTeachers.values()],
      busyRooms: [...busyRooms.values()],
      allBusyTeacherIds: [...allBusyTeacherIds],
      allBusyRoomIds: [...allBusyRoomIds],
    };
  }
}
