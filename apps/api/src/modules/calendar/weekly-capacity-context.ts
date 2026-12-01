import { weeklyCapacityMinutes } from '@unilim-edt/shared';
import type { Prisma } from '../../generated/prisma/client';
import type { CapacityPromotion } from './weekly-capacity';

/**
 * Lectures en base dont a besoin le contrôle de capacité horaire (`weekly-capacity.ts`), communes
 * à l'ajout ou la modification d'un créneau et à l'import CSV.
 */

/** Ce que la capacité horaire de la semaine lit d'un créneau. */
export const CAPACITY_SELECT = {
  id: true,
  durationMinutes: true,
  isNeutralized: true,
  isEvaluation: true,
  isExtraTimeIncluded: true,
  extraTimeMinutes: true,
  promotionId: true,
  groupId: true,
  subgroupId: true,
} satisfies Prisma.SlotSelect;

/**
 * Publics d'une année (groupes et sous-groupes non archivés seulement) et capacité horaire de
 * ses semaines, pour le contrôle de `findWeeklyOverload`.
 */
export async function loadCapacityContext(
  client: Prisma.TransactionClient,
  yearId: number,
): Promise<{ promotions: CapacityPromotion[]; capacityMinutes: number }> {
  // Requêtes l'une après l'autre : une transaction n'a qu'une connexion
  const year = await client.year.findUniqueOrThrow({
    where: { id: yearId },
    select: { lunchMinutes: true },
  });
  const promotions = await client.promotion.findMany({
    where: { yearId },
    select: {
      id: true,
      name: true,
      groups: {
        where: { archived: false },
        select: {
          id: true,
          name: true,
          subgroups: {
            where: { archived: false },
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
          },
        },
        orderBy: { name: 'asc' },
      },
    },
    orderBy: { name: 'asc' },
  });
  return { promotions, capacityMinutes: weeklyCapacityMinutes(year.lunchMinutes) };
}
