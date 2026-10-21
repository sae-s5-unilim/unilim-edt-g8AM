import { describe, expect, it } from 'vitest';
import {
  displaySizes,
  readCompactPreference,
  saveCompactPreference,
  type CompactStorage,
} from './displaySizes';

describe('displaySizes', () => {
  it('garde les tailles habituelles hors vue compacte', () => {
    expect(displaySizes(false)).toEqual({ slotHeight: 28, slotWidth: 60, dayRowMinHeight: 110 });
  });

  it('rapproche les créneaux en vue compacte', () => {
    const normal = displaySizes(false);
    const compact = displaySizes(true);
    expect(compact.slotHeight).toBeLessThan(normal.slotHeight);
    expect(compact.slotWidth).toBeLessThan(normal.slotWidth);
    expect(compact.dayRowMinHeight).toBeLessThan(normal.dayRowMinHeight);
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
