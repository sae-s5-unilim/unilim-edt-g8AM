import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  createTeachingSchema,
  SetTeachingRooms,
  SetTeachingTeachers,
  TeacherTeachingAssignment,
  Teaching,
  TeachingRoom,
  TeachingTeacherItem,
  updateTeachingSchema,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { toHourVolume } from '../../common/mappers';
import type { CourseType, Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type TeachingRow = Prisma.TeachingGetPayload<object>;

interface CalculatedTeachingVolume {
  cm: number;
  td: number;
  tp: number;
}

const toTeaching = (t: TeachingRow, calc?: CalculatedTeachingVolume): Teaching => ({
  id: t.id,
  yearId: t.yearId,
  periodId: t.periodId,
  apogeeCode: t.apogeeCode,
  title: t.title,
  cm: calc
    ? { initial: calc.cm, continued: t.cmHoursContinued ? Number(t.cmHoursContinued) : null }
    : toHourVolume(t.cmHoursInitial, t.cmHoursContinued),
  td: calc
    ? { initial: calc.td, continued: t.tdHoursContinued ? Number(t.tdHoursContinued) : null }
    : toHourVolume(t.tdHoursInitial, t.tdHoursContinued),
  tp: calc
    ? { initial: calc.tp, continued: t.tpHoursContinued ? Number(t.tpHoursContinued) : null }
    : toHourVolume(t.tpHoursInitial, t.tpHoursContinued),
  cmRequiresComputers: t.cmRequiresComputers,
  tdRequiresComputers: t.tdRequiresComputers,
  tpRequiresComputers: t.tpRequiresComputers,
  allowsAutonomy: t.allowsAutonomy,
});

type HourFields = Pick<
  Prisma.TeachingUncheckedUpdateInput,
  | 'cmHoursInitial'
  | 'cmHoursContinued'
  | 'tdHoursInitial'
  | 'tdHoursContinued'
  | 'tpHoursInitial'
  | 'tpHoursContinued'
>;

/** Volumes { initial, continued } -> colonnes de la base, seulement pour les types envoyés. */
function hourColumns(input: z.output<typeof updateTeachingSchema>): HourFields {
  const columns: HourFields = {};
  if (input.cm) {
    columns.cmHoursInitial = input.cm.initial;
    columns.cmHoursContinued = input.cm.continued;
  }
  if (input.td) {
    columns.tdHoursInitial = input.td.initial;
    columns.tdHoursContinued = input.td.continued;
  }
  if (input.tp) {
    columns.tpHoursInitial = input.tp.initial;
    columns.tpHoursContinued = input.tp.continued;
  }
  return columns;
}

@Injectable()
export class TeachingsService {
  constructor(private readonly prisma: PrismaService) {}

  private calculateSlotVolumes(
    slots: Array<{
      teachingId: number;
      courseType: CourseType;
      durationMinutes: number;
      promotionId: number | null;
      groupId: number | null;
      subgroupId: number | null;
    }>,
  ): Map<number, CalculatedTeachingVolume> {
    const volumesByTeaching = new Map<number, CalculatedTeachingVolume>();
    if (slots.length === 0) return volumesByTeaching;

    const slotsByTeachingAndType = new Map<string, typeof slots>();
    for (const s of slots) {
      const key = `${s.teachingId}:${s.courseType}`;
      const list = slotsByTeachingAndType.get(key) ?? [];
      list.push(s);
      slotsByTeachingAndType.set(key, list);
    }

    const teachingIds = new Set(slots.map((s) => s.teachingId));

    for (const tId of teachingIds) {
      const calc: CalculatedTeachingVolume = { cm: 0, td: 0, tp: 0 };
      for (const type of ['CM', 'TD', 'TP'] as const) {
        const typeSlots = slotsByTeachingAndType.get(`${tId}:${type}`) ?? [];
        if (typeSlots.length === 0) {
          continue;
        }

        if (type === 'CM') {
          const byAudience = new Map<string, number>();
          for (const s of typeSlots) {
            const aud = s.groupId ? `g_${s.groupId}` : 'promo';
            byAudience.set(aud, (byAudience.get(aud) ?? 0) + s.durationMinutes / 60);
          }
          if (byAudience.size === 1 && byAudience.has('promo')) {
            calc.cm = byAudience.get('promo')!;
          } else {
            const promoHours = byAudience.get('promo') ?? 0;
            let maxGroup = 0;
            for (const [aud, h] of byAudience.entries()) {
              if (aud !== 'promo' && h > maxGroup) maxGroup = h;
            }
            calc.cm = promoHours + (maxGroup || (byAudience.get('promo') ?? 0));
          }
        } else if (type === 'TD') {
          const byGroup = new Map<number, number>();
          let promoHours = 0;
          for (const s of typeSlots) {
            if (s.groupId) {
              byGroup.set(s.groupId, (byGroup.get(s.groupId) ?? 0) + s.durationMinutes / 60);
            } else {
              promoHours += s.durationMinutes / 60;
            }
          }
          const maxGroup = byGroup.size > 0 ? Math.max(...byGroup.values()) : 0;
          calc.td = promoHours + maxGroup;
        } else if (type === 'TP') {
          const bySubgroup = new Map<number, number>();
          let otherHours = 0;
          for (const s of typeSlots) {
            if (s.subgroupId) {
              bySubgroup.set(
                s.subgroupId,
                (bySubgroup.get(s.subgroupId) ?? 0) + s.durationMinutes / 60,
              );
            } else {
              otherHours += s.durationMinutes / 60;
            }
          }
          const maxSubgroup = bySubgroup.size > 0 ? Math.max(...bySubgroup.values()) : 0;
          calc.tp = otherHours + maxSubgroup;
        }
      }
      volumesByTeaching.set(tId, calc);
    }

    return volumesByTeaching;
  }

  async list(yearId: number): Promise<Teaching[]> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const [rows, slots] = await Promise.all([
      this.prisma.teaching.findMany({
        where: { yearId },
        orderBy: { apogeeCode: 'asc' },
      }),
      this.prisma.slot.findMany({
        where: { week: { yearId } },
        select: {
          teachingId: true,
          courseType: true,
          durationMinutes: true,
          promotionId: true,
          groupId: true,
          subgroupId: true,
        },
      }),
    ]);

    const calculatedVolumes = this.calculateSlotVolumes(slots);
    return rows.map((row) => toTeaching(row, calculatedVolumes.get(row.id)));
  }

  async get(id: number): Promise<Teaching> {
    const row = await this.prisma.teaching.findUniqueOrThrow({ where: { id } });
    const slots = await this.prisma.slot.findMany({
      where: { teachingId: id },
      select: {
        teachingId: true,
        courseType: true,
        durationMinutes: true,
        promotionId: true,
        groupId: true,
        subgroupId: true,
      },
    });
    const calculatedVolumes = this.calculateSlotVolumes(slots);
    return toTeaching(row, calculatedVolumes.get(id));
  }

  async create(yearId: number, input: z.output<typeof createTeachingSchema>): Promise<Teaching> {
    const row = await this.prisma.teaching.create({
      data: {
        yearId,
        periodId: input.periodId,
        apogeeCode: input.apogeeCode,
        title: input.title,
        cmHoursInitial: input.cm.initial,
        cmHoursContinued: input.cm.continued,
        tdHoursInitial: input.td.initial,
        tdHoursContinued: input.td.continued,
        tpHoursInitial: input.tp.initial,
        tpHoursContinued: input.tp.continued,
        cmRequiresComputers: input.cmRequiresComputers ?? false,
        tdRequiresComputers: input.tdRequiresComputers ?? false,
        tpRequiresComputers: input.tpRequiresComputers ?? true,
        allowsAutonomy: input.allowsAutonomy ?? false,
      },
    });
    return toTeaching(row);
  }

  async update(id: number, input: z.output<typeof updateTeachingSchema>): Promise<Teaching> {
    const row = await this.prisma.teaching.update({
      where: { id },
      data: {
        periodId: input.periodId,
        apogeeCode: input.apogeeCode,
        title: input.title,
        ...hourColumns(input),
        ...(input.cmRequiresComputers !== undefined
          ? { cmRequiresComputers: input.cmRequiresComputers }
          : {}),
        ...(input.tdRequiresComputers !== undefined
          ? { tdRequiresComputers: input.tdRequiresComputers }
          : {}),
        ...(input.tpRequiresComputers !== undefined
          ? { tpRequiresComputers: input.tpRequiresComputers }
          : {}),
        ...(input.allowsAutonomy !== undefined ? { allowsAutonomy: input.allowsAutonomy } : {}),
      },
    });
    return toTeaching(row);
  }

  async remove(id: number): Promise<void> {
    await this.prisma.teaching.delete({ where: { id } });
  }

  async rooms(teachingId: number): Promise<TeachingRoom[]> {
    await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: { id: true },
    });
    return this.prisma.teachingRoom.findMany({
      where: { teachingId },
      select: { roomId: true, courseType: true },
      orderBy: [{ courseType: 'asc' }, { roomId: 'asc' }],
    });
  }

  /** Remplace la liste des salles possibles d'un enseignement. */
  async setRooms(teachingId: number, rooms: SetTeachingRooms): Promise<TeachingRoom[]> {
    await this.prisma.$transaction([
      this.prisma.teachingRoom.deleteMany({ where: { teachingId } }),
      this.prisma.teachingRoom.createMany({
        data: rooms.map((r) => ({ teachingId, ...r })),
        skipDuplicates: true,
      }),
    ]);
    return this.rooms(teachingId);
  }

  async teachers(teachingId: number): Promise<TeacherTeachingAssignment[]> {
    await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: { id: true },
    });

    const slotTeachers = await this.prisma.slotTeacher.findMany({
      where: { slot: { teachingId } },
      select: {
        teacherId: true,
        slot: { select: { teachingId: true, courseType: true } },
        teacher: {
          select: {
            id: true,
            yearId: true,
            userId: true,
            user: { select: { acronym: true, firstName: true, lastName: true } },
          },
        },
      },
    });

    if (slotTeachers.length > 0) {
      const map = new Map<string, TeacherTeachingAssignment>();
      for (const st of slotTeachers) {
        const key = `${st.slot.teachingId}-${st.teacherId}-${st.slot.courseType}`;
        if (!map.has(key)) {
          map.set(key, {
            teacherId: st.teacherId,
            teachingId: st.slot.teachingId,
            courseType: st.slot.courseType,
            hours: null,
            teacher: {
              id: st.teacher.id,
              userId: st.teacher.userId,
              acronym: st.teacher.user.acronym,
              firstName: st.teacher.user.firstName,
              lastName: st.teacher.user.lastName,
            },
          });
        }
      }
      return Array.from(map.values()).sort((a, b) => {
        if (a.courseType !== b.courseType) return a.courseType.localeCompare(b.courseType);
        return (a.teacher?.lastName ?? '').localeCompare(b.teacher?.lastName ?? '');
      });
    }

    const links = await this.prisma.teacherTeaching.findMany({
      where: { teachingId },
      include: {
        teacher: {
          include: { user: { select: { acronym: true, firstName: true, lastName: true } } },
        },
      },
      orderBy: [{ courseType: 'asc' }, { teacher: { user: { acronym: 'asc' } } }],
    });
    return links.map((link) => ({
      teacherId: link.teacherId,
      teachingId: link.teachingId,
      courseType: link.courseType,
      hours: link.hours !== null ? Number(link.hours) : null,
      teacher: {
        id: link.teacher.id,
        yearId: link.teacher.yearId,
        userId: link.teacher.userId,
        acronym: link.teacher.user.acronym,
        firstName: link.teacher.user.firstName,
        lastName: link.teacher.user.lastName,
      },
    }));
  }

  /** Tous les rattachements enseignants-enseignements d'une année extraits du prévisionnel. */
  async allYearAssignments(yearId: number): Promise<TeacherTeachingAssignment[]> {
    const slotTeachers = await this.prisma.slotTeacher.findMany({
      where: { slot: { teaching: { yearId } } },
      select: {
        teacherId: true,
        slot: { select: { teachingId: true, courseType: true } },
        teacher: {
          select: {
            id: true,
            yearId: true,
            userId: true,
            user: { select: { acronym: true, firstName: true, lastName: true } },
          },
        },
      },
    });

    if (slotTeachers.length > 0) {
      const map = new Map<string, TeacherTeachingAssignment>();
      for (const st of slotTeachers) {
        const key = `${st.slot.teachingId}-${st.teacherId}-${st.slot.courseType}`;
        if (!map.has(key)) {
          map.set(key, {
            teacherId: st.teacherId,
            teachingId: st.slot.teachingId,
            courseType: st.slot.courseType,
            hours: null,
            teacher: {
              id: st.teacher.id,
              userId: st.teacher.userId,
              acronym: st.teacher.user.acronym,
              firstName: st.teacher.user.firstName,
              lastName: st.teacher.user.lastName,
            },
          });
        }
      }
      return Array.from(map.values()).sort((a, b) => {
        if (a.teachingId !== b.teachingId) return a.teachingId - b.teachingId;
        const nameA = a.teacher?.lastName ?? '';
        const nameB = b.teacher?.lastName ?? '';
        return nameA.localeCompare(nameB);
      });
    }

    const rows = await this.prisma.teacherTeaching.findMany({
      where: { teaching: { yearId } },
      include: {
        teacher: {
          include: { user: true },
        },
      },
      orderBy: [{ teachingId: 'asc' }, { teacher: { user: { lastName: 'asc' } } }],
    });
    return rows.map((link) => ({
      teacherId: link.teacherId,
      teachingId: link.teachingId,
      courseType: link.courseType,
      hours: link.hours !== null ? Number(link.hours) : null,
      teacher: {
        id: link.teacher.id,
        yearId: link.teacher.yearId,
        userId: link.teacher.userId,
        acronym: link.teacher.user.acronym,
        firstName: link.teacher.user.firstName,
        lastName: link.teacher.user.lastName,
      },
    }));
  }

  /** Remplace la liste des enseignants rattachés à un enseignement. */
  async setTeachers(
    teachingId: number,
    input: SetTeachingTeachers,
  ): Promise<TeacherTeachingAssignment[]> {
    const teaching = await this.prisma.teaching.findUniqueOrThrow({
      where: { id: teachingId },
      select: { id: true, yearId: true },
    });

    const items: TeachingTeacherItem[] = input.assignments
      ? input.assignments
      : (input.teacherIds ?? []).map((teacherId) => ({
          teacherId,
          courseType: 'TD' as const,
          hours: null,
        }));

    if (items.length > 0) {
      const teacherIds = [...new Set(items.map((i) => i.teacherId))];
      const teachers = await this.prisma.teacher.findMany({
        where: { id: { in: teacherIds } },
        select: { id: true, yearId: true },
      });
      if (teachers.length !== teacherIds.length) {
        throw new NotFoundException('Un ou plusieurs enseignants sont introuvables.');
      }
      const alien = teachers.find((t) => t.yearId !== teaching.yearId);
      if (alien) {
        throw new BadRequestException(
          "L'enseignant n'appartient pas à la même année que l'enseignement.",
        );
      }
    }

    await this.prisma.$transaction([
      this.prisma.teacherTeaching.deleteMany({ where: { teachingId } }),
      this.prisma.teacherTeaching.createMany({
        data: items.map((i) => ({
          teachingId,
          teacherId: i.teacherId,
          courseType: i.courseType,
          hours: i.hours !== null ? i.hours : null,
        })),
        skipDuplicates: true,
      }),
    ]);
    return this.teachers(teachingId);
  }
}
