import { describe, expect, it } from 'vitest';
import {
  dayRowHeight,
  displaySizes,
  readCompactPreference,
  saveCompactPreference,
  type CompactStorage,
} from './displaySizes';
import { TOTAL_SLOTS } from './gridTime';

describe('displaySizes', () => {
  it('garde les tailles habituelles hors vue compacte', () => {
    expect(displaySizes(false)).toEqual({
      slotHeight: 28,
      slotWidth: 60,
      dayRowMinHeight: 110,
      groupLineMinHeight: 24,
    });
  });

  it('rapproche les créneaux en vue compacte', () => {
    const normal = displaySizes(false);
    const compact = displaySizes(true);
    expect(compact.slotHeight).toBeLessThan(normal.slotHeight);
    expect(compact.slotWidth).toBeLessThan(normal.slotWidth);
    expect(compact.dayRowMinHeight).toBeLessThan(normal.dayRowMinHeight);
    expect(compact.groupLineMinHeight).toBeLessThan(normal.groupLineMinHeight);
  });

  it('agrandit la vue compacte sur un grand écran, sans dépasser la vue normale', () => {
    const small = displaySizes(true, { width: 800, height: 400 });
    const large = displaySizes(true, { width: 2400, height: 1300 });
    expect(small).toEqual(displaySizes(true));
    expect(large.slotWidth).toBe(displaySizes(false).slotWidth);
    expect(large.slotHeight).toBe(24);
    expect(large.dayRowMinHeight).toBe(displaySizes(false).dayRowMinHeight);
  });

  it('garde toute la journée visible en vue compacte', () => {
    const width = 1400;
    const { slotWidth } = displaySizes(true, { width, height: 900 });
    expect(slotWidth * TOTAL_SLOTS).toBeLessThanOrEqual(width);
  });

  it('ne tient pas compte de l’écran en vue normale', () => {
    expect(displaySizes(false, { width: 2400, height: 1300 })).toEqual(displaySizes(false));
  });
});

describe('dayRowHeight', () => {
  it('garde la hauteur minimale d’un jour avec peu de groupes', () => {
    expect(dayRowHeight(displaySizes(true), 2)).toBe(70);
  });

  it('grandit avec le nombre de lignes de groupes, même en vue compacte', () => {
    expect(dayRowHeight(displaySizes(true), 6)).toBe(6 * 20);
    expect(dayRowHeight(displaySizes(false), 6)).toBe(6 * 24);
  });
});

describe('préférence de la vue compacte', () => {
  const memoryStorage = (): CompactStorage & { values: Map<string, string> } => {
    const values = new Map<string, string>();
    return {
      values,
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => void values.set(key, value),
    };
  };

  it('est désactivée tant que rien n’a été choisi', () => {
    expect(readCompactPreference(memoryStorage())).toBe(false);
  });

  it('retrouve le choix enregistré', () => {
    const storage = memoryStorage();
    saveCompactPreference(storage, true);
    expect(readCompactPreference(storage)).toBe(true);
    saveCompactPreference(storage, false);
    expect(readCompactPreference(storage)).toBe(false);
  });

  it('ne plante pas sans stockage ou si le stockage refuse', () => {
    const broken: CompactStorage = {
      getItem: () => {
        throw new Error('stockage bloqué');
      },
      setItem: () => {
        throw new Error('stockage bloqué');
      },
    };
    expect(readCompactPreference(undefined)).toBe(false);
    expect(readCompactPreference(broken)).toBe(false);
    expect(() => saveCompactPreference(broken, true)).not.toThrow();
    expect(() => saveCompactPreference(undefined, true)).not.toThrow();
  });
});
