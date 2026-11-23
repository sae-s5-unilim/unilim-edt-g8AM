import { describe, expect, it } from 'vitest';
import type { GenerationCheck, GenerationCheckMissingSlot } from '@unilim-edt/shared';
import { formatMinutes, missingSlotsByWeek, unbalancedPromotions } from './generationCheck';

const slot = (slotId: number, weekId: number, weekName: string): GenerationCheckMissingSlot => ({
  slotId,
  weekId,
  weekName,
  promotionId: 1,
  teachingTitle: 'Développement web',
  courseType: 'TD',
  audience: 'G1',
  durationMinutes: 90,
});

const check = (overrides: Partial<GenerationCheck> = {}): GenerationCheck => ({
  weekId: 5,
  missingSlots: [],
  promotions: [],
  hasIssues: false,
  ...overrides,
});

describe('formatMinutes', () => {
  it('écrit les heures et les minutes', () => {
    expect(formatMinutes(210)).toBe('3 h 30');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(30)).toBe('30 min');
    expect(formatMinutes(65)).toBe('1 h 05');
    expect(formatMinutes(0)).toBe('0 min');
  });
});

describe('missingSlotsByWeek', () => {
  it('regroupe les créneaux manquants par semaine, dans l’ordre reçu', () => {
    const grouped = missingSlotsByWeek(
      check({ missingSlots: [slot(1, 10, 'S01'), slot(2, 10, 'S01'), slot(3, 11, 'S02')] }),
    );

    expect(grouped.map(({ weekName, slots }) => [weekName, slots.length])).toEqual([
      ['S01', 2],
      ['S02', 1],
    ]);
  });

  it('ne renvoie rien quand il ne manque aucun cours', () => {
    expect(missingSlotsByWeek(check())).toEqual([]);
  });
});

describe('unbalancedPromotions', () => {
  it('ne garde que les promotions dont les groupes diffèrent', () => {
    const promotion = (promotionId: number, isBalanced: boolean) => ({
      promotionId,
      promotionName: `BUT${promotionId}`,
      groups: [],
      isBalanced,
    });

    const result = unbalancedPromotions(
      check({ promotions: [promotion(1, true), promotion(2, false)] }),
    );

    expect(result.map(({ promotionId }) => promotionId)).toEqual([2]);
  });
});
