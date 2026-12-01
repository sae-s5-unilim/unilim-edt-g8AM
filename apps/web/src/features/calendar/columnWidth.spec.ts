import { describe, expect, it } from 'vitest';
import { SlotType } from '@/types/models/calendars';
import {
  ADD_ROOM,
  CM_ADD_ROOM,
  CM_SLOT_WIDTH,
  LABEL_WIDTH,
  LEVEL_GAP,
  MIN_CELL_WIDTH,
  SLOT_WIDTH,
  columnWidth,
  headerWidth,
  slotWidth,
} from './columnWidth';

describe('columnWidth', () => {
  it('fait la largeur de la case la plus remplie en lecture seule', () => {
    expect(columnWidth(5, false, SlotType.TD)).toBe(5 * SLOT_WIDTH);
  });

  it("ajoute la bande d'ajout quand le calendrier est modifiable", () => {
    expect(columnWidth(5, true, SlotType.TP)).toBe(5 * SLOT_WIDTH + ADD_ROOM);
  });

  it('garde une largeur minimale aux colonnes TD et TP', () => {
    expect(columnWidth(1, true, SlotType.TD)).toBe(MIN_CELL_WIDTH);
  });

  it('rétrécit la colonne CM : créneaux plus étroits, pas de largeur minimale', () => {
    expect(columnWidth(4, true, SlotType.CM)).toBe(4 * CM_SLOT_WIDTH + CM_ADD_ROOM);
    expect(columnWidth(1, false, SlotType.CM)).toBe(CM_SLOT_WIDTH);
  });

  it('donne la largeur du créneau selon le type de la case', () => {
    expect(slotWidth(SlotType.CM)).toBe(CM_SLOT_WIDTH);
    expect(slotWidth(SlotType.TP)).toBe(SLOT_WIDTH);
  });
});

describe('headerWidth', () => {
  it("s'arrête au bord des cases CM : l'étiquette et la case, sans l'écart qui suit", () => {
    expect(headerWidth(2, true, SlotType.CM)).toBe(LABEL_WIDTH + 2 * CM_SLOT_WIDTH + CM_ADD_ROOM);
  });

  it("fait commencer TD et TP par l'écart qui les sépare de la colonne précédente", () => {
    expect(headerWidth(1, true, SlotType.TD)).toBe(LEVEL_GAP + LABEL_WIDTH + MIN_CELL_WIDTH);
    expect(headerWidth(1, true, SlotType.TP)).toBe(LEVEL_GAP + LABEL_WIDTH + MIN_CELL_WIDTH);
  });
});
