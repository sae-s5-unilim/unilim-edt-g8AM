import { describe, expect, it } from 'vitest';
import { countWaitingEntries } from './waiting-counts';

describe('countWaitingEntries', () => {
  const groups = [
    { id: 2, promotionId: 1, subgroups: [{ id: 6 }, { id: 7 }] },
    { id: 3, promotionId: 1, subgroups: [] },
    { id: 4, promotionId: 9, subgroups: [] },
  ];

  it('compte pour chaque public ce que sa zone d’attente montre', () => {
    const counts = countWaitingEntries(
      [
        // 2 CM de la promotion 1, 1 TD du groupe 2, 3 TP du sous-groupe 6
        { promotionId: 1, groupId: null, subgroupId: null, count: 2 },
        { promotionId: 1, groupId: 2, subgroupId: null, count: 1 },
        { promotionId: 1, groupId: 2, subgroupId: 6, count: 3 },
      ],
      groups,
    );
    expect(counts).toEqual({
      promotions: { 1: 6 },
      groups: { 2: 6, 3: 2 },
      subgroups: { 6: 6, 7: 3 },
    });
  });

  it('compte pour un groupe les TP de ses sous-groupes, enregistrés sans groupe', () => {
    const counts = countWaitingEntries(
      [
        { promotionId: 1, groupId: 2, subgroupId: null, count: 1 },
        { promotionId: 1, groupId: null, subgroupId: 7, count: 2 },
      ],
      groups,
    );
    expect(counts.groups[2]).toBe(3);
    expect(counts.subgroups).toEqual({ 6: 1, 7: 3 });
  });

  it('n’affiche aucun public sans cours en attente', () => {
    expect(countWaitingEntries([], groups)).toEqual({ promotions: {}, groups: {}, subgroups: {} });
  });
});
