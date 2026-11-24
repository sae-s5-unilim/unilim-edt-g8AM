import { Injectable } from '@nestjs/common';
import type {
  GenerationCheck,
  GenerationCheckGroup,
  GenerationCheckMissingSlot,
  GenerationCheckPromotion,
} from '@unilim-edt/shared';
import { PrismaService } from '../../prisma/prisma.service';

/** Un groupe sans sous-groupe, ou un sous-groupe : là où le volume horaire se mesure. */
interface Leaf {
  promotionId: number;
  /** Groupe parent (pour un sous-groupe, son groupe ; pour un groupe sans sous-groupe, lui-même). */
  groupId: number;
  group: GenerationCheckGroup;
}

function leaf(
  promotionId: number,
  groupId: number,
  group: Pick<GenerationCheckGroup, 'id' | 'name' | 'kind'>,
): Leaf {
  return { promotionId, groupId, group: { ...group, expectedMinutes: 0, coveredMinutes: 0 } };
}

/**
 * Vérifie, avant de générer une semaine, les semaines précédentes de l'année :
 * - les créneaux du prévisionnel qui n'ont ni cours placé ni cours reporté ;
 * - le volume horaire de chaque groupe, qui doit être le même au sein d'une promotion.
 *
 * Un créneau compte une seule fois : placé, ou « reporté » (sa copie, placée ou en attente, est
 * dans une autre semaine). La copie n'a pas de créneau, elle n'ajoute donc jamais ses heures.
 * Les créneaux neutralisés n'ont pas d'heures à placer et sont ignorés.
 */
@Injectable()
export class GenerationCheckService {
  constructor(private readonly prisma: PrismaService) {}

  async check(weekId: number, promotionIds?: number[]): Promise<GenerationCheck> {
    const week = await this.prisma.week.findUniqueOrThrow({
      where: { id: weekId },
      select: { yearId: true, number: true },
    });

    const promotions = await this.prisma.promotion.findMany({
      where: {
        yearId: week.yearId,
        ...(promotionIds === undefined ? {} : { id: { in: promotionIds } }),
      },
      // Un groupe archivé n'a plus de cours : il fausserait la comparaison des volumes
      include: {
        groups: {
          where: { archived: false },
          include: { subgroups: { where: { archived: false } } },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    const slots = await this.prisma.slot.findMany({
      where: { week: { yearId: week.yearId, number: { lt: week.number } }, isNeutralized: false },
      select: {
        id: true,
        weekId: true,
        courseType: true,
        durationMinutes: true,
        promotionId: true,
        groupId: true,
        subgroupId: true,
        week: { select: { name: true } },
        teaching: { select: { title: true } },
        promotion: { select: { name: true } },
        group: { select: { name: true, promotionId: true } },
        subgroup: { select: { name: true, group: { select: { id: true, promotionId: true } } } },
        timetableEntry: { select: { weekday: true, postponedToId: true } },
      },
      orderBy: [{ week: { number: 'asc' } }, { id: 'asc' }],
    });

    const leaves = promotions.flatMap((promotion) =>
      promotion.groups.flatMap((group): Leaf[] =>
        group.subgroups.length === 0
          ? [leaf(promotion.id, group.id, { id: group.id, name: group.name, kind: 'group' })]
          : group.subgroups.map((subgroup) =>
              leaf(promotion.id, group.id, {
                id: subgroup.id,
                name: subgroup.name,
                kind: 'subgroup',
              }),
            ),
      ),
    );

    const missingSlots: GenerationCheckMissingSlot[] = [];
    for (const slot of slots) {
      const entry = slot.timetableEntry;
      const covered = entry !== null && (entry.weekday !== null || entry.postponedToId !== null);

      // La promotion et le groupe parent du créneau, quel que soit son public
      const promotionId =
        slot.promotionId ?? slot.group?.promotionId ?? slot.subgroup?.group.promotionId;
      if (promotionId === undefined || !promotions.some(({ id }) => id === promotionId)) continue;
      const groupId = slot.groupId ?? slot.subgroup?.group.id ?? null;

      for (const target of leaves) {
        if (target.promotionId !== promotionId) continue;
        const concerned =
          slot.subgroupId !== null
            ? target.group.kind === 'subgroup' && target.group.id === slot.subgroupId
            : groupId !== null
              ? target.groupId === groupId
              : true; // un créneau de promotion concerne tous ses groupes
        if (!concerned) continue;
        target.group.expectedMinutes += slot.durationMinutes;
        if (covered) target.group.coveredMinutes += slot.durationMinutes;
      }

      if (!covered) {
        missingSlots.push({
          slotId: slot.id,
          weekId: slot.weekId,
          weekName: slot.week.name,
          promotionId,
          teachingTitle: slot.teaching.title,
          courseType: slot.courseType,
          audience: slot.subgroup?.name ?? slot.group?.name ?? slot.promotion?.name ?? '',
          durationMinutes: slot.durationMinutes,
        });
      }
    }

    const result: GenerationCheckPromotion[] = promotions.map((promotion) => {
      const groups = leaves
        .filter((target) => target.promotionId === promotion.id)
        .map((target) => target.group);
      return {
        promotionId: promotion.id,
        promotionName: promotion.name,
        groups,
        isBalanced: new Set(groups.map((group) => group.coveredMinutes)).size <= 1,
      };
    });

    return {
      weekId,
      missingSlots,
      promotions: result,
      hasIssues: missingSlots.length > 0 || result.some((promotion) => !promotion.isBalanced),
    };
  }
}
