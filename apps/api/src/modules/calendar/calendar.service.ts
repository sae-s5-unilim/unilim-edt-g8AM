import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  CreateSlot,
  PlanningAudience,
  PlanningContent,
  Slot,
  TeachingPlanning,
  UpdateSlot,
} from '@unilim-edt/shared';
import { assertTiersTemps, tiersTempsApres, touchesTiersTemps } from '../../common/tiers-temps';
import { assertWeekNotCompleted } from '../../common/week-completion';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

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
    isExtraTimeIncluded: row.isExtraTimeIncluded,
    extraTimeMinutes: row.extraTimeMinutes,
    isAutonomous: row.isAutonomous,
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
    isExtraTimeIncluded: slot.isExtraTimeIncluded,
    extraTimeMinutes: slot.extraTimeMinutes,
    isAutonomous: slot.isAutonomous,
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
          // Les groupes et sous-groupes archivés n'ont plus de ligne dans le calendrier
          groups: {
            where: { archived: false },
            select: {
              id: true,
              name: true,
              subgroups: { where: { archived: false }, select: { id: true, name: true } },
            },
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
    if (input.durationMinutes % 30) {
      throw new BadRequestException("La durée du cours n'est pas un multiple de 30.");
    }
    assertTiersTemps(input.durationMinutes, input);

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
        isExtraTimeIncluded: input.isExtraTimeIncluded,
        extraTimeMinutes: input.extraTimeMinutes,
        isAutonomous: input.isAutonomous,
        isReplaced: input.isReplaced,
        teachers: { create: input.teacherIds.map((teacherId) => ({ teacherId })) },
      },
      include: SLOT_INCLUDE,
    });
    return (await this.decorate([row]))[0]!;
  }

  async update(id: number, input: UpdateSlot): Promise<Slot> {
    await this.assertSlotWeekOpen(id);

    const data: Prisma.SlotUpdateInput = {};
    if (input.durationMinutes !== undefined) {
      if (input.durationMinutes % 30) {
        throw new BadRequestException("La durée du cours n'est pas un multiple de 30.");
      }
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
    if (input.isExtraTimeIncluded !== undefined) {
      data.isExtraTimeIncluded = input.isExtraTimeIncluded;
    }
    if (input.extraTimeMinutes !== undefined) {
      data.extraTimeMinutes = input.extraTimeMinutes;
    }
    if (input.isAutonomous !== undefined) {
      data.isAutonomous = input.isAutonomous;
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
    if (touchesTiersTemps(input)) {
      const current = await this.prisma.slot.findUniqueOrThrow({
        where: { id },
        select: {
          durationMinutes: true,
          isEvaluation: true,
          isExtraTimeIncluded: true,
          extraTimeMinutes: true,
        },
      });
      const after = tiersTempsApres(current, input);
      assertTiersTemps(after.durationMinutes, after.cours);
    }

    const row = await this.prisma.slot.update({ where: { id }, data, include: SLOT_INCLUDE });
    return (await this.decorate([row]))[0]!;
  }

  /** Supprime un créneau. Le cours placé qui en découle suit (#2). */
  async remove(id: number): Promise<void> {
    await this.assertSlotWeekOpen(id);
    await this.prisma.slot.delete({ where: { id } });
  }

  /**
   * Un créneau d'une semaine réalisée ne se modifie ni ne se supprime plus : son cours placé en
   * dépend et disparaîtrait avec lui (suppression en cascade). Lève 404 si le créneau n'existe pas,
   * 409 si sa semaine est réalisée.
   */
  private async assertSlotWeekOpen(id: number): Promise<void> {
    const { weekId } = await this.prisma.slot.findUniqueOrThrow({
      where: { id },
      select: { weekId: true },
    });
    await assertWeekNotCompleted(this.prisma, weekId);
  }
}
