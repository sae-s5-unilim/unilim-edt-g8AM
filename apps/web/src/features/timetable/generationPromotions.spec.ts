import { describe, expect, it } from 'vitest';
import { promotionsToGenerate } from './generationPromotions';

const A1 = { id: 1, label: 'A1' };
const A2 = { id: 2, label: 'A2' };
const A3 = { id: 3, label: 'A3' };

describe('promotionsToGenerate', () => {
  it('garde seulement les promotions cochées', () => {
    expect(promotionsToGenerate([A1, A2, A3], [2, 3])).toEqual([A2, A3]);
  });

  it("garde l'ordre des promotions, quel que soit l'ordre des cases cochées", () => {
    expect(promotionsToGenerate([A1, A2, A3], [3, 1])).toEqual([A1, A3]);
  });

  it('ne renvoie rien si aucune promotion n’est cochée', () => {
    expect(promotionsToGenerate([A1, A2, A3], [])).toEqual([]);
  });

  it('ignore un identifiant qui ne correspond à aucune promotion', () => {
    expect(promotionsToGenerate([A1, A2], [2, 99])).toEqual([A2]);
  });
});
