import { Injectable } from '@nestjs/common';
import type {
  AvailabilityConflicts,
  AvailableTeacher,
  CheckAvailability,
  CreateSlot,
  PlanningAudience,
  PlanningContent,
  Slot,
  TeachingPlanning,
  UpdateSlot,
} from '@unilim-edt/shared';
import { fromTimeOfDay } from '../../common/mappers';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** Heure stockée en `time` : Prisma la rend au 1er janvier 1970 en UTC, d'où les `getUTC…`. */
const toMinutes = (value: Date): number => value.getUTCHours() * 60 + value.getUTCMinutes();

const SLOT_INCLUDE = {
  teaching: { select: { id: true, title: true, apogeeCode: true } },
  promotion: { select: { id: true, name: true } },
  group: { select: { id: true, name: true } },
  subgroup: { select: { id: true, name: true } },
  timetableEntry: { select: { id: true } },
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
} satisfies Prisma.SlotInclude;

type SlotRow = Prisma.SlotGetPayload<{ include: typeof SLOT_INCLUDE }>;

function toSlot(row: SlotRow, possibleRoomIds: number[]): Slot {
  return {
    id: row.id,
    weekId: row.weekId,
    teachingId: row.teachingId,
    teaching: row.teaching,
    courseType: row.courseType,
    durationMinutes: row.durationMinutes,
    promotionId: row.promotionId,
    groupId: row.groupId,
    subgroupId: row.subgroupId,
    promotion: row.promotion,
    group: row.group,
    subgroup: row.subgroup,
    teachers: row.teachers.map((link) => ({
      id: link.teacher.id,
      acronym: link.teacher.user.acronym,
      firstName: link.teacher.user.firstName,
      lastName: link.teacher.user.lastName,
    })),
    substituteTeacherId: row.substituteTeacherId,
    isNeutralized: row.isNeutralized,
    isEvaluation: row.isEvaluation,
    isReplaced: row.isReplaced,
    possibleRoomIds,
    timetableEntryId: row.timetableEntry?.id ?? null,
  };
}

/** Un créneau, tel que le calendrier prévisionnel l'affiche (durées en heures). */
function toContent(slot: Slot): PlanningContent {
  const teachers = slot.teachers.map((teacher) => ({ id: teacher.id, code: teacher.acronym }));
  return {
    id: slot.id,
    hours: slot.durationMinutes / 60,
    type: slot.courseType,
    teachers,
    teacherIds: teachers.map((teacher) => teacher.id),
    teacherCodes: teachers.map((teacher) => teacher.code),
    substituteId: slot.substituteTeacherId,
    isNeutralized: slot.isNeutralized,
    isEvaluation: slot.isEvaluation,
    isReplaced: slot.isReplaced,
    weekId: slot.weekId,
    teachingId: slot.teachingId,
    possibleRoomIds: slot.possibleRoomIds,
    ...(slot.promotionId === null ? {} : { promotionId: slot.promotionId }),
    ...(slot.groupId === null ? {} : { groupId: slot.groupId }),
    ...(slot.subgroupId === null ? {} : { subgroupId: slot.subgroupId }),
  };
}

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Salles déclarées possibles, par enseignement et type de cours. Une seule requête pour tous
   * les créneaux affichés, plutôt qu'une par créneau.
   */
  private async possibleRooms(rows: SlotRow[]): Promise<Map<string, number[]>> {
    const teachingIds = [...new Set(rows.map((row) => row.teachingId))];
    if (teachingIds.length === 0) {
      return new Map();
    }
    const links = await this.prisma.teachingRoom.findMany({
      where: { teachingId: { in: teachingIds } },
      select: { teachingId: true, courseType: true, roomId: true },
    });
    const byKey = new Map<string, number[]>();
    for (const link of links) {
      const key = `${link.teachingId}:${link.courseType}`;
      byKey.set(key, [...(byKey.get(key) ?? []), link.roomId]);
    }
    return byKey;
  }

  private async decorate(rows: SlotRow[]): Promise<Slot[]> {
    const rooms = await this.possibleRooms(rows);
    return rows.map((row) => toSlot(row, rooms.get(`${row.teachingId}:${row.courseType}`) ?? []));
  }

  /** Créneaux prévisionnels d'une semaine. */
  async list(weekId: number): Promise<Slot[]> {
    await this.prisma.week.findUniqueOrThrow({ where: { id: weekId }, select: { id: true } });
    const rows = await this.prisma.slot.findMany({
      where: { weekId },
      include: SLOT_INCLUDE,
      orderBy: { id: 'asc' },
    });
    return this.decorate(rows);
  }

  async get(id: number): Promise<Slot> {
    const row = await this.prisma.slot.findUniqueOrThrow({ where: { id }, include: SLOT_INCLUDE });
    return (await this.decorate([row]))[0]!;
  }

  /**
   * Prévisionnel d'un enseignement : ses créneaux semaine par semaine, et ce qu'il reste à
   * placer par rapport au volume horaire annoncé.
   *
   * Chaque semaine est rendue sous la forme qu'attend le calendrier : la promotion porte ses
   * CM, ses groupes portent leurs TD, leurs sous-groupes portent leurs TP. Les publics sans
   * créneau apparaissent quand même, pour que toutes les lignes restent affichées.
   * Référence : legacy CalendarController::getCalendarData.
   */
  async planning(teachingId: number): Promise<TeachingPlanning> {
    const teaching = await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: {
        id: true,
        yearId: true,
        periodId: true,
      },
    });

    const [weeks, rows, promotions] = await Promise.all([
      this.prisma.week.findMany({
        where: { yearId: teaching.yearId },
        select: { id: true, name: true, number: true },
        orderBy: { number: 'asc' },
      }),
      this.prisma.slot.findMany({
        where: { teachingId },
        include: SLOT_INCLUDE,
        orderBy: { id: 'asc' },
      }),
      this.prisma.promotion.findMany({
        where: {
          yearId: teaching.yearId,
          // Un enseignement rattaché à une période ne concerne que les promotions qui la suivent.
          ...(teaching.periodId === null
            ? {}
            : { periods: { some: { periodId: teaching.periodId } } }),
        },
        select: {
          id: true,
          name: true,
          groups: {
            select: { id: true, name: true, subgroups: { select: { id: true, name: true } } },
            orderBy: { name: 'asc' },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const slots = await this.decorate(rows);

    return {
      teachingId,
      year: { id: teaching.yearId },
      weeks: weeks.map((week) => ({
        id: week.id,
        week: week.number,
        name: week.name,
        groups: promotions.map((promotion) =>
          this.audienceTree(
            promotion,
            slots.filter((slot) => slot.weekId === week.id),
          ),
        ),
      })),
    };
  }

  /** Une promotion, ses groupes et ses sous-groupes, garnis des créneaux qui les concernent. */
  private audienceTree(
    promotion: {
      id: number;
      name: string;
      groups: { id: number; name: string; subgroups: { id: number; name: string }[] }[];
    },
    slots: Slot[],
  ): PlanningAudience {
    return {
      id: promotion.id,
      promotionId: promotion.id,
      name: promotion.name,
      type: 'CM',
      contents: slots
        .filter((slot) => slot.promotionId === promotion.id)
        .map((slot) => toContent(slot)),
      groups: promotion.groups.map((group) => ({
        id: group.id,
        promotionId: promotion.id,
        name: group.name,
        type: 'TD' as const,
        contents: slots.filter((slot) => slot.groupId === group.id).map((slot) => toContent(slot)),
        groups: group.subgroups.map((subgroup) => ({
          id: subgroup.id,
          promotionId: promotion.id,
          name: subgroup.name,
          type: 'TP' as const,
          contents: slots
            .filter((slot) => slot.subgroupId === subgroup.id)
            .map((slot) => toContent(slot)),
        })),
      })),
    };
  }

  async create(input: CreateSlot): Promise<Slot> {
    const row = await this.prisma.slot.create({
      data: {
        weekId: input.weekId,
        teachingId: input.teachingId,
        courseType: input.courseType,
        durationMinutes: input.durationMinutes,
        promotionId: input.promotionId ?? null,
        groupId: input.groupId ?? null,
        subgroupId: input.subgroupId ?? null,
        substituteTeacherId: input.substituteTeacherId ?? null,
        isNeutralized: input.isNeutralized,
        isEvaluation: input.isEvaluation,
        isReplaced: input.isReplaced,
        teachers: { create: input.teacherIds.map((teacherId) => ({ teacherId })) },
      },
      include: SLOT_INCLUDE,
    });
    return (await this.decorate([row]))[0]!;
  }

  async update(id: number, input: UpdateSlot): Promise<Slot> {
    const data: Prisma.SlotUpdateInput = {};
    if (input.durationMinutes !== undefined) {
      data.durationMinutes = input.durationMinutes;
    }
    if ('substituteTeacherId' in input) {
      data.substituteTeacher =
        input.substituteTeacherId == null
          ? { disconnect: true }
          : { connect: { id: input.substituteTeacherId } };
    }
    if (input.isNeutralized !== undefined) {
      data.isNeutralized = input.isNeutralized;
    }
    if (input.isEvaluation !== undefined) {
      data.isEvaluation = input.isEvaluation;
    }
    if (input.isReplaced !== undefined) {
      data.isReplaced = input.isReplaced;
    }
    if (input.teacherIds !== undefined) {
      data.teachers = {
        deleteMany: {},
        create: input.teacherIds.map((teacherId) => ({ teacherId })),
      };
    }

    const row = await this.prisma.slot.update({ where: { id }, data, include: SLOT_INCLUDE });
    return (await this.decorate([row]))[0]!;
  }

  /** Supprime un créneau. Le cours placé qui en découle suit (#2). */
  async remove(id: number): Promise<void> {
    await this.prisma.slot.delete({ where: { id } });
  }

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
   *
   * Référence : legacy/app/Http/Controllers/Api/CalendarController.php, checkAvailability.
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
