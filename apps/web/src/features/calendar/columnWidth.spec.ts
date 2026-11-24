import { describe, expect, it } from 'vitest';
import { ADD_ROOM, SLOT_WIDTH, columnWidth } from './columnWidth';

describe('columnWidth', () => {
  it('fait la largeur de la case la plus remplie en lecture seule', () => {
    expect(columnWidth(3, false)).toBe(3 * SLOT_WIDTH);
  });

  it("ajoute la bande d'ajout quand le calendrier est modifiable", () => {
    expect(columnWidth(3, true)).toBe(3 * SLOT_WIDTH + ADD_ROOM);
  });
});
