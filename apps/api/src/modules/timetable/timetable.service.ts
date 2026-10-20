import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  LOCK_WITHOUT_PLACEMENT_MESSAGE,
  type CreateTimetableEntry,
  type ListTimetableEntriesQuery,
  type PlacementOptionsResponse,
  type TimetableEntry,
  type UpdateTimetableEntry,
  type WaitingCounts,
} from '@unilim-edt/shared';
import { toUnavailableRanges } from '../../common/availability';
import { fromTimeOfDay, toTimeOfDay } from '../../common/mappers';
import type { Prisma } from '../../generated/prisma/client';
import { Weekday } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';

const ENTRY_INCLUDE = {
  teaching: { select: { id: true, title: true, apogeeCode: true } },
  group: { select: { id: true, name: true } },
  subgroup: { select: { id: true, name: true } },
  rooms: { select: { room: { select: { id: true, name: true } } } },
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
} satisfies Prisma.TimetableEntryInclude;

type EntryRow = Prisma.TimetableEntryGetPayload<{ include: typeof ENTRY_INCLUDE }>;

function toEntry(row: EntryRow): TimetableEntry {
  return {
    id: row.id,
    weekId: row.weekId,
    slotId: row.slotId,
    teachingId: row.teachingId,
    teaching: row.teaching,
    courseType: row.courseType,
    promotionId: row.promotionId,
    groupId: row.groupId,
    subgroupId: row.subgroupId,
    group: row.group,
    subgroup: row.subgroup,
    weekday: row.weekday,
    startTime: row.startTime === null ? null : toTimeOfDay(row.startTime),
    durationMinutes: row.durationMinutes,
    isNeutralized: row.isNeutralized,
    isEvaluation: row.isEvaluation,
    isAutonomous: row.isAutonomous,
    isLocked: row.isLocked,
    unplacedReason: row.unplacedReason,
    isReplaced: row.isReplaced,
    rooms: row.rooms.map((link) => link.room),
    teachers: row.teachers.map((link) => ({
      id: link.teacher.id,
      acronym: link.teacher.user.acronym,
      firstName: link.teacher.user.firstName,
      lastName: link.teacher.user.lastName,
    })),
  };
}

@Injectable()
export class TimetableService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Cours placés d'une semaine pour un public donné.
   *
   * Un groupe voit ses propres cours et ceux de sa promotion ; un sous-groupe voit les siens,
   * ceux de son groupe et ceux de sa promotion. C'est ce que l'ancienne application faisait,
   * et c'est ce qu'attend la grille : un étudiant de sous-groupe suit bien les CM de sa
   * promotion et les TD de son groupe.
   */
  async list(query: ListTimetableEntriesQuery): Promise<TimetableEntry[]> {
    const audience = await this.audienceFilter(query);
    const rows = await this.prisma.timetableEntry.findMany({
      where: { weekId: query.weekId, ...audience },
      include: ENTRY_INCLUDE,
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toEntry);
  }

  private async audienceFilter(
    query: ListTimetableEntriesQuery,
  ): Promise<Prisma.TimetableEntryWhereInput> {
    if (query.promotionId !== undefined) {
      return { promotionId: query.promotionId };
    }

    if (query.groupId !== undefined) {
      const group = await this.prisma.group.findUniqueOrThrow({
        where: { id: query.groupId },
        select: { id: true, promotionId: true },
      });
      return {
        OR: [
          { groupId: group.id },
          { promotionId: group.promotionId, groupId: null, subgroupId: null },
        ],
      };
    }

    const subgroup = await this.prisma.subgroup.findUniqueOrThrow({
      where: { id: query.subgroupId },
      select: { id: true, group: { select: { id: true, promotionId: true } } },
    });
    return {
      OR: [
        { subgroupId: subgroup.id },
        { groupId: subgroup.group.id, subgroupId: null },
        { promotionId: subgroup.group.promotionId, groupId: null, subgroupId: null },
      ],
    };
  }

  async get(id: number): Promise<TimetableEntry> {
    const row = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  /** Ajoute un cours à la main, posé dans la grille ou non. */
  async create(weekId: number, input: CreateTimetableEntry): Promise<TimetableEntry> {
    await this.prisma.week.findUniqueOrThrow({ where: { id: weekId }, select: { id: true } });

    const row = await this.prisma.timetableEntry.create({
      data: {
        weekId,
        promotionId: input.promotionId,
        groupId: input.groupId ?? null,
        subgroupId: input.subgroupId ?? null,
        teachingId: input.teachingId,
        courseType: input.courseType,
        durationMinutes: input.durationMinutes,
        weekday: input.weekday ?? null,
        startTime: input.startTime == null ? null : fromTimeOfDay(input.startTime),
        isNeutralized: input.isNeutralized,
        isEvaluation: input.isEvaluation,
        isAutonomous: input.isAutonomous,
        isLocked: input.isLocked,
        isReplaced: input.isReplaced,
        rooms: { create: input.roomIds.map((roomId) => ({ roomId })) },
        teachers: { create: input.teacherIds.map((teacherId) => ({ teacherId })) },
      },
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  async update(id: number, input: UpdateTimetableEntry): Promise<TimetableEntry> {
    const existing = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
    });

    const targetWeekday = 'weekday' in input ? input.weekday : existing.weekday;
    const targetStartTime =
      'startTime' in input
        ? input.startTime
        : existing.startTime
          ? toTimeOfDay(existing.startTime)
          : null;
    const isPlaced = targetWeekday != null && targetStartTime != null;

    if (input.isLocked === true && !isPlaced) {
      throw new BadRequestException(LOCK_WITHOUT_PLACEMENT_MESSAGE);
    }

    if (
      ('weekday' in input || 'startTime' in input) &&
      targetWeekday !== null &&
      targetWeekday !== undefined &&
      targetStartTime !== null &&
      targetStartTime !== undefined
    ) {
      const options = await this.placementOptions(existing.weekId, id);
      const dayIndex = EVALUATED_WEEKDAYS.indexOf(targetWeekday);
      const isAvailable = options.availability[dayIndex]?.[targetStartTime] ?? false;
      if (!isAvailable) {
        throw new BadRequestException(
          'Le créneau sélectionné ne respecte pas les contraintes de placement.',
        );
      }
    }

    const data: Prisma.TimetableEntryUpdateInput = {};
    if ('weekday' in input) {
      data.weekday = input.weekday ?? null;
    }
    if ('startTime' in input) {
      data.startTime = input.startTime == null ? null : fromTimeOfDay(input.startTime);
    }
    if (input.durationMinutes !== undefined) {
      data.durationMinutes = input.durationMinutes;
    }
    if (input.isNeutralized !== undefined) {
      data.isNeutralized = input.isNeutralized;
    }
    if (input.isEvaluation !== undefined) {
      data.isEvaluation = input.isEvaluation;
    }
    if (input.isAutonomous !== undefined) {
      data.isAutonomous = input.isAutonomous;
    }
    if (input.isLocked !== undefined) {
      data.isLocked = input.isLocked;
    }
    if (!isPlaced) {
      // Un cours remis en attente n'a plus d'emplacement à figer : il perd son verrou.
      data.isLocked = false;
    } else if ('weekday' in input) {
      // Un cours qu'on pose dans la grille n'a plus de motif de refus de la génération.
      data.unplacedReason = null;
    }
    if (input.isReplaced !== undefined) {
      data.isReplaced = input.isReplaced;
    }
    if (input.roomIds !== undefined) {
      data.rooms = { deleteMany: {}, create: input.roomIds.map((roomId) => ({ roomId })) };
    }
    if (input.teacherIds !== undefined) {
      data.teachers = {
        deleteMany: {},
        create: input.teacherIds.map((teacherId) => ({ teacherId })),
      };
    }

    const row = await this.prisma.timetableEntry.update({
      where: { id },
      data,
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  async remove(id: number): Promise<void> {
    await this.prisma.timetableEntry.delete({ where: { id } });
  }

  /**
   * Nombre de cours en attente (sans jour ni heure) d'une semaine, par public.
   *
   * Chaque cours est compté sur son seul public : un cours de groupe ne compte ni pour sa
   * promotion ni pour ses sous-groupes, sinon un même cours apparaîtrait plusieurs fois.
   */
  async waitingCounts(weekId: number): Promise<WaitingCounts> {
    await this.prisma.week.findUniqueOrThrow({ where: { id: weekId }, select: { id: true } });

    const rows = await this.prisma.timetableEntry.groupBy({
      by: ['promotionId', 'groupId', 'subgroupId'],
      where: { weekId, weekday: null },
      _count: { _all: true },
    });

    const counts: WaitingCounts = { promotions: {}, groups: {}, subgroups: {} };
    for (const row of rows) {
      const count = row._count._all;
      if (row.subgroupId !== null) {
        counts.subgroups[row.subgroupId] = (counts.subgroups[row.subgroupId] ?? 0) + count;
      } else if (row.groupId !== null) {
        counts.groups[row.groupId] = (counts.groups[row.groupId] ?? 0) + count;
      } else {
        counts.promotions[row.promotionId] = (counts.promotions[row.promotionId] ?? 0) + count;
      }
    }
    return counts;
  }

  /**
   * Plages où un cours peut être déplacé dans une semaine (#58).
   *
   * Évalue pour chaque créneau de 30 min les contraintes suivantes :
   * - Horaires autorisés de l'établissement (8h00 - 19h30 la semaine, 8h00 - 12h00 le samedi)
   * - Pause repas obligatoire d'au moins 1h continue entre 12h00 et 14h00 (étudiants et enseignants)
   * - Pas de conflit d'étudiants (ex. un CM et un TD de la même promotion ne peuvent avoir lieu en même temps)
   * - Un enseignant ne peut pas avoir deux cours en même temps
   * - Indisponibilités des enseignants (règles UNAVAILABLE et AVAILABLE)
   * - Salles disponibles (si le cours est assigné à des salles)
   */
  async placementOptions(weekId: number, timetableId: number): Promise<PlacementOptionsResponse> {
    const targetEntry = await this.prisma.timetableEntry.findUnique({
      where: { id: timetableId },
      include: {
        teachers: { select: { teacherId: true } },
        rooms: { select: { roomId: true } },
        subgroup: { select: { id: true, groupId: true } },
        teaching: { select: { yearId: true } },
      },
    });

    if (!targetEntry) {
      throw new NotFoundException('Créneau introuvable');
    }

    if (targetEntry.weekId !== weekId) {
      throw new BadRequestException('Le créneau n’appartient pas à la semaine indiquée.');
    }

    const targetAudience: EntryAudience = {
      promotionId: targetEntry.promotionId,
      groupId: targetEntry.groupId ?? targetEntry.subgroup?.groupId ?? null,
      subgroupId: targetEntry.subgroupId ?? null,
      level:
        targetEntry.subgroupId !== null
          ? 'subgroup'
          : targetEntry.groupId !== null
            ? 'group'
            : 'promotion',
    };

    const targetTeacherIds = targetEntry.teachers.map((t) => t.teacherId);
    const targetRoomIds = targetEntry.rooms.map((r) => r.roomId);
    const duration = targetEntry.durationMinutes;

    // Récupérer tous les autres cours déjà posés sur la semaine
    const weekEntries = await this.prisma.timetableEntry.findMany({
      where: {
        weekId,
        id: { not: timetableId },
        weekday: { not: null },
        startTime: { not: null },
      },
      include: {
        teachers: { select: { teacherId: true } },
        rooms: { select: { roomId: true } },
        subgroup: { select: { id: true, groupId: true } },
      },
    });

    // Indisponibilités des enseignants concernés
    const teacherAvailabilities =
      targetTeacherIds.length > 0
        ? await this.prisma.teacherAvailability.findMany({
            where: {
              teacherId: { in: targetTeacherIds },
              OR: [{ weekId: null }, { weekId }],
            },
          })
        : [];

    // Indisponibilités des salles concernées
    const roomAvailabilities =
      targetRoomIds.length > 0
        ? await this.prisma.roomAvailability.findMany({
            where: {
              roomId: { in: targetRoomIds },
              yearId: targetEntry.teaching.yearId,
              OR: [{ weekId: null }, { weekId }],
            },
          })
        : [];

    // Noms lisibles, pour expliquer pourquoi un créneau est refusé.
    const [teachers, rooms] = await Promise.all([
      targetTeacherIds.length > 0
        ? this.prisma.teacher.findMany({
            where: { id: { in: targetTeacherIds } },
            select: { id: true, user: { select: { acronym: true } } },
          })
        : [],
      targetRoomIds.length > 0
        ? this.prisma.room.findMany({
            where: { id: { in: targetRoomIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);
    const teacherName = (id: number) =>
      teachers.find((t) => t.id === id)?.user.acronym ?? 'Un enseignant';
    const roomName = (id: number) => rooms.find((r) => r.id === id)?.name ?? 'une salle';

    const availability: Record<number, Record<string, boolean>> = {};
    const reasons: Record<number, Record<string, string>> = {};

    for (let dayIndex = 0; dayIndex < EVALUATED_WEEKDAYS.length; dayIndex++) {
      const weekday = EVALUATED_WEEKDAYS[dayIndex]!;
      const dayAvailability: Record<string, boolean> = {};
      const dayReasons: Record<string, string> = {};
      availability[dayIndex] = dayAvailability;
      reasons[dayIndex] = dayReasons;

      const isSaturday = dayIndex === 5;
      const dayClosingMinutes = isSaturday ? 12 * 60 : 19 * 60 + 30;

      const dayEntries = weekEntries
        .filter((e) => e.weekday === weekday && e.startTime !== null)
        .map((e) => {
          const startMin = e.startTime!.getUTCHours() * 60 + e.startTime!.getUTCMinutes();
          const audience: EntryAudience = {
            promotionId: e.promotionId,
            groupId: e.groupId ?? e.subgroup?.groupId ?? null,
            subgroupId: e.subgroupId ?? null,
            level: e.subgroupId !== null ? 'subgroup' : e.groupId !== null ? 'group' : 'promotion',
          };
          return {
            id: e.id,
            start: startMin,
            end: startMin + e.durationMinutes,
            audience,
            teacherIds: e.teachers.map((t) => t.teacherId),
            roomIds: e.rooms.map((r) => r.roomId),
          };
        });

      for (let hour = 8; hour < 20; hour++) {
        for (let minute = 0; minute < 60; minute += 30) {
          if (isSaturday && hour >= 12) break;
          if (!isSaturday && hour >= 19 && minute >= 30) break;

          const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
          const startMinutes = hour * 60 + minute;
          const endMinutes = startMinutes + duration;

          // Un créneau refusé garde la première règle enfreinte : c'est celle qu'on explique.
          const refuse = (message: string) => {
            dayAvailability[timeStr] = false;
            dayReasons[timeStr] = message;
          };
          const overlaps = (other: { start: number; end: number }) =>
            Math.max(startMinutes, other.start) < Math.min(endMinutes, other.end);

          // 1. Horaires de l'établissement
          if (startMinutes < 8 * 60 || endMinutes > dayClosingMinutes) {
            refuse(
              isSaturday
                ? 'Le cours finirait après la fermeture de l’établissement le samedi (12 h).'
                : 'Le cours finirait après la fermeture de l’établissement (19 h 30).',
            );
            continue;
          }

          // 2. Pause déjeuner d'au moins 1h continue entre 12h00 et 14h00
          if (!isSaturday) {
            const studentExistingDayEntries = dayEntries
              .filter((e) => hasAudienceConflict(targetAudience, e.audience))
              .map((e) => ({ start: e.start, end: e.end }));

            if (
              !checkLunchBreak(studentExistingDayEntries, {
                start: startMinutes,
                end: endMinutes,
              })
            ) {
              refuse(
                'Les étudiants n’auraient plus une heure de pause déjeuner entre 12 h et 14 h.',
              );
              continue;
            }

            let teacherLunchConflict: number | null = null;
            for (const teacherId of targetTeacherIds) {
              const teacherExistingDayEntries = dayEntries
                .filter((e) => e.teacherIds.includes(teacherId))
                .map((e) => ({ start: e.start, end: e.end }));

              if (
                !checkLunchBreak(teacherExistingDayEntries, {
                  start: startMinutes,
                  end: endMinutes,
                })
              ) {
                teacherLunchConflict = teacherId;
                break;
              }
            }
            if (teacherLunchConflict !== null) {
              refuse(
                `${teacherName(teacherLunchConflict)} n’aurait plus une heure de pause déjeuner entre 12 h et 14 h.`,
              );
              continue;
            }
          }

          // 3. Conflits d'étudiants (pas de CM en même temps que TD/TP, etc.)
          const studentConflict = dayEntries.some(
            (other) => overlaps(other) && hasAudienceConflict(targetAudience, other.audience),
          );
          if (studentConflict) {
            refuse(
              'Les étudiants concernés (promotion, groupe ou sous-groupe) ont déjà cours à ce moment.',
            );
            continue;
          }

          // 4. Conflits d'enseignants (un enseignant ne peut pas avoir deux cours en même temps)
          let busyTeacher: number | null = null;
          for (const other of dayEntries) {
            if (!overlaps(other)) continue;
            const shared = targetTeacherIds.find((id) => other.teacherIds.includes(id));
            if (shared !== undefined) {
              busyTeacher = shared;
              break;
            }
          }
          if (busyTeacher !== null) {
            refuse(`${teacherName(busyTeacher)} a déjà un cours à ce moment.`);
            continue;
          }

          // 5. Conflits de salles
          let busyRoom: number | null = null;
          if (targetRoomIds.length > 0) {
            for (const other of dayEntries) {
              if (!overlaps(other)) continue;
              const shared = targetRoomIds.find((id) => other.roomIds.includes(id));
              if (shared !== undefined) {
                busyRoom = shared;
                break;
              }
            }
          }
          if (busyRoom !== null) {
            refuse(`La salle ${roomName(busyRoom)} est déjà occupée à ce moment.`);
            continue;
          }

          // 6. Indisponibilités des enseignants
          let unavailableTeacher: number | null = null;
          for (const teacherId of targetTeacherIds) {
            const rules = teacherAvailabilities.filter(
              (r) => r.teacherId === teacherId && r.weekday === weekday && r.nature === 'STRICT',
            );
            if (toUnavailableRanges(rules).some(overlaps)) {
              unavailableTeacher = teacherId;
              break;
            }
          }
          if (unavailableTeacher !== null) {
            refuse(`${teacherName(unavailableTeacher)} est indisponible à ce moment.`);
            continue;
          }

          // 7. Indisponibilités des salles
          let unavailableRoom: number | null = null;
          for (const roomId of targetRoomIds) {
            const rules = roomAvailabilities.filter(
              (r) => r.roomId === roomId && r.weekday === weekday && r.nature === 'STRICT',
            );
            if (toUnavailableRanges(rules).some(overlaps)) {
              unavailableRoom = roomId;
              break;
            }
          }
          if (unavailableRoom !== null) {
            refuse(`La salle ${roomName(unavailableRoom)} est indisponible à ce moment.`);
            continue;
          }

          dayAvailability[timeStr] = true;
        }
      }
    }

    return {
      availability,
      reasons,
      duration,
    };
  }
}

interface EntryAudience {
  promotionId: number;
  groupId: number | null;
  subgroupId: number | null;
  level: 'promotion' | 'group' | 'subgroup';
}

function hasAudienceConflict(a: EntryAudience, b: EntryAudience): boolean {
  if (a.promotionId !== b.promotionId) {
    return false;
  }
  if (a.level === 'promotion' || b.level === 'promotion') {
    return true;
  }
  if (a.groupId === b.groupId && a.groupId !== null) {
    if (a.level === 'group' || b.level === 'group') {
      return true;
    }
    return a.subgroupId === b.subgroupId;
  }
  return false;
}

function checkLunchBreak(
  existingEntries: Array<{ start: number; end: number }>,
  target: { start: number; end: number },
): boolean {
  const LUNCH_START = 12 * 60; // 720 (12:00)
  const LUNCH_MID = 12 * 60 + 30; // 750 (12:30)
  const LUNCH_END = 14 * 60; // 840 (14:00)
  const MIN_BREAK = 60; // 60 min

  // Le cours testé lui-même ne peut pas occuper plus de 60 min dans [12:00, 14:00],
  // sinon il ne reste pas 1h continue possible pour déjeuner.
  const targetOverlap = Math.max(
    0,
    Math.min(LUNCH_END, target.end) - Math.max(LUNCH_START, target.start),
  );
  if (targetOverlap > 60) {
    return false;
  }

  // Cours existants du matin (commençant avant 12h30)
  const morningEntries = existingEntries.filter((e) => e.start < LUNCH_MID);
  const existingMorningEnd =
    morningEntries.length > 0 ? Math.max(...morningEntries.map((e) => e.end)) : null;

  // Cours existants de l'après-midi (se terminant après 12h30)
  const afternoonEntries = existingEntries.filter((e) => e.end > LUNCH_MID);
  const existingAfternoonStart =
    afternoonEntries.length > 0 ? Math.min(...afternoonEntries.map((e) => e.start)) : null;

  // 1. Si le cours testé est placé le matin (début avant 12h30)
  if (target.start < LUNCH_MID) {
    const effectiveMorningEnd =
      existingMorningEnd !== null ? Math.max(existingMorningEnd, target.end) : target.end;
    if (existingAfternoonStart !== null) {
      if (existingAfternoonStart - effectiveMorningEnd < MIN_BREAK) {
        return false;
      }
    }
  }

  // 2. Si le cours testé est placé l'après-midi (fin après 12h30)
  if (target.end > LUNCH_MID) {
    const effectiveAfternoonStart =
      existingAfternoonStart !== null
        ? Math.min(existingAfternoonStart, target.start)
        : target.start;
    if (existingMorningEnd !== null) {
      if (effectiveAfternoonStart - existingMorningEnd < MIN_BREAK) {
        return false;
      }
    }
  }

  return true;
}

const EVALUATED_WEEKDAYS: Weekday[] = [
  Weekday.MONDAY,
  Weekday.TUESDAY,
  Weekday.WEDNESDAY,
  Weekday.THURSDAY,
  Weekday.FRIDAY,
  Weekday.SATURDAY,
];
