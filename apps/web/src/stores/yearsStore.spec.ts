import { describe, expect, it } from 'vitest';
import { latestYearIndex } from './yearsStore';

describe('latestYearIndex', () => {
  it('choisit l’année la plus récente, quel que soit l’ordre reçu', () => {
    expect(latestYearIndex([{ name: '2024-2025' }, { name: '2025-2026' }])).toBe(1);
    expect(latestYearIndex([{ name: '2025-2026' }, { name: '2023-2024' }])).toBe(0);
  });

  it('vaut -1 sans année', () => {
    expect(latestYearIndex([])).toBe(-1);
  });
});
