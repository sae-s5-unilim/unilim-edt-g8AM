import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { createTeachingSchema, Teaching, updateTeachingSchema } from '@unilim-edt/shared';
import type { z } from 'zod';
import { toHourVolume } from '../../common/mappers';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { calculateSlotVolumes, type CalculatedTeachingVolume } from './teaching-volumes';

type TeachingRow = Prisma.TeachingGetPayload<object>;

/** Ce qu'il faut lire d'un créneau prévisionnel pour calculer les volumes horaires. */
const SLOT_VOLUME_SELECT = {
  teachingId: true,
  courseType: true,
  durationMinutes: true,
  promotionId: true,
  groupId: true,
  subgroupId: true,
} satisfies Prisma.SlotSelect;

const toTeaching = (t: TeachingRow, calc?: CalculatedTeachingVolume): Teaching => ({
  id: t.id,
  yearId: t.yearId,
  periodId: t.periodId,
  promotionId: t.promotionId,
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

/** Public d'un créneau prévisionnel, ramené à sa promotion. */
const SLOT_PROMOTION_SELECT = {
  promotion: { select: { id: true, name: true } },
  group: { select: { promotion: { select: { id: true, name: true } } } },
  subgroup: { select: { group: { select: { promotion: { select: { id: true, name: true } } } } } },
} satisfies Prisma.SlotSelect;

type SlotPromotion = Prisma.SlotGetPayload<{ select: typeof SLOT_PROMOTION_SELECT }>;

type PromotionName = { id: number; name: string };

const promotionOfSlot = (slot: SlotPromotion): PromotionName | null =>
  slot.promotion ?? slot.group?.promotion ?? slot.subgroup?.group.promotion ?? null;

/**
 * Semestre et promotion à écrire : choisir l'un vide l'autre quand il n'est pas envoyé, pour qu'un
 * enseignement n'ait jamais les deux.
 */
function periodColumns(
  input: Pick<z.output<typeof updateTeachingSchema>, 'periodId' | 'promotionId'>,
): Pick<Prisma.TeachingUncheckedUpdateInput, 'periodId' | 'promotionId'> {
  return {
    periodId: input.promotionId != null ? null : input.periodId,
    promotionId: input.periodId != null ? null : input.promotionId,
  };
}

/**
 * Enseignements d'une année. Leurs volumes horaires initiaux sont ceux du prévisionnel dès qu'il a
 * des créneaux (`teaching-volumes.ts`) ; les rattachements sont dans `TeachingLinksService`.
 */
@Injectable()
export class TeachingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(yearId: number): Promise<Teaching[]> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const [rows, slots] = await Promise.all([
      this.prisma.teaching.findMany({
        where: { yearId },
        orderBy: { apogeeCode: 'asc' },
      }),
      this.prisma.slot.findMany({ where: { week: { yearId } }, select: SLOT_VOLUME_SELECT }),
    ]);

    const calculatedVolumes = calculateSlotVolumes(slots);
    return rows.map((row) => toTeaching(row, calculatedVolumes.get(row.id)));
  }

  async get(id: number): Promise<Teaching> {
    const row = await this.prisma.teaching.findUniqueOrThrow({ where: { id } });
    const slots = await this.prisma.slot.findMany({
      where: { teachingId: id },
      select: SLOT_VOLUME_SELECT,
    });
    const calculatedVolumes = calculateSlotVolumes(slots);
    return toTeaching(row, calculatedVolumes.get(id));
  }

  async create(yearId: number, input: z.output<typeof createTeachingSchema>): Promise<Teaching> {
    if (input.promotionId !== null) await this.assertPromotionOfYear(input.promotionId, yearId);
    const row = await this.prisma.teaching.create({
      data: {
        yearId,
        periodId: input.periodId,
        promotionId: input.promotionId,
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
    if (input.promotionId != null) {
      const { yearId } = await this.prisma.teaching.findUniqueOrThrow({
        where: { id },
        select: { yearId: true },
      });
      const promotion = await this.assertPromotionOfYear(input.promotionId, yearId);
      await this.assertSlotsOfPromotion(id, promotion);
    }
    const row = await this.prisma.teaching.update({
      where: { id },
      data: {
        ...periodColumns(input),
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

  /** Promotion de l'année de l'enseignement, sinon 400. */
  private async assertPromotionOfYear(promotionId: number, yearId: number): Promise<PromotionName> {
    const promotion = await this.prisma.promotion.findUnique({
      where: { id: promotionId },
      select: { id: true, name: true, yearId: true },
    });
    if (promotion?.yearId !== yearId) {
      throw new BadRequestException(
        "Cette promotion n'appartient pas à l'année de l'enseignement.",
      );
    }
    return promotion;
  }

  /**
   * Refuse (409) de rattacher à une promotion un enseignement qui a des créneaux pour une autre :
   * le calendrier prévisionnel ne les afficherait plus, sans qu'ils soient supprimés.
   */
  private async assertSlotsOfPromotion(
    teachingId: number,
    promotion: PromotionName,
  ): Promise<void> {
    const slots = await this.prisma.slot.findMany({
      where: { teachingId },
      select: SLOT_PROMOTION_SELECT,
    });
    const others = slots
      .map(promotionOfSlot)
      .filter((p): p is PromotionName => p !== null && p.id !== promotion.id);
    if (others.length === 0) return;
    const names = [...new Set(others.map((p) => p.name))].sort().join(', ');
    const count = others.length === 1 ? 'un créneau' : `${others.length} créneaux`;
    throw new ConflictException(
      `Cet enseignement a déjà ${count} pour ${names} dans le prévisionnel. ` +
        `Déplacez-les ou supprimez-les avant de le rattacher à ${promotion.name}.`,
    );
  }

  async remove(id: number): Promise<void> {
    await this.prisma.teaching.delete({ where: { id } });
  }
}
