import type { WaitingCounts } from '@unilim-edt/shared';

/** Nombre de cours en attente d'un même public (promotion, groupe, sous-groupe). */
export interface WaitingAudienceCount {
  promotionId: number;
  groupId: number | null;
  subgroupId: number | null;
  count: number;
}

/** Groupes de l'année, avec leurs sous-groupes. */
export interface GroupTree {
  id: number;
  promotionId: number;
  subgroups: Array<{ id: number }>;
}

const add = (map: Map<number, number>, id: number, count: number) =>
  map.set(id, (map.get(id) ?? 0) + count);

/** Nombre posé seulement s'il n'est pas nul : la zone d'attente n'affiche pas de « 0 ». */
const put = (target: Record<string, number>, id: number, count: number) => {
  if (count > 0) target[id] = count;
};

/**
 * Nombre de cours en attente que chaque public voit : une promotion, tous ses cours ; un groupe,
 * les siens, ceux de ses sous-groupes et ceux de sa promotion ; un sous-groupe, les siens, ceux de
 * son groupe et ceux de sa promotion. Un même cours compte donc pour plusieurs publics.
 */
export function countWaitingEntries(
  rows: WaitingAudienceCount[],
  groups: GroupTree[],
): WaitingCounts {
  // Cours de toute la promotion, d'un groupe (hors sous-groupes) et d'un sous-groupe
  const byPromotion = new Map<number, number>();
  const promotionWide = new Map<number, number>();
  const groupOnly = new Map<number, number>();
  const bySubgroup = new Map<number, number>();
  for (const { promotionId, groupId, subgroupId, count } of rows) {
    add(byPromotion, promotionId, count);
    if (subgroupId !== null) add(bySubgroup, subgroupId, count);
    if (groupId !== null && subgroupId === null) add(groupOnly, groupId, count);
    if (groupId === null && subgroupId === null) add(promotionWide, promotionId, count);
  }

  const counts: WaitingCounts = { promotions: {}, groups: {}, subgroups: {} };
  for (const [promotionId, count] of byPromotion) put(counts.promotions, promotionId, count);
  for (const group of groups) {
    const promotion = promotionWide.get(group.promotionId) ?? 0;
    const parent = groupOnly.get(group.id) ?? 0;
    const ofSubgroups = group.subgroups.reduce(
      (sum, subgroup) => sum + (bySubgroup.get(subgroup.id) ?? 0),
      0,
    );
    put(counts.groups, group.id, parent + ofSubgroups + promotion);
    for (const subgroup of group.subgroups) {
      put(counts.subgroups, subgroup.id, (bySubgroup.get(subgroup.id) ?? 0) + parent + promotion);
    }
  }
  return counts;
}
