import { describe, expect, it } from 'vitest';
import { latestYearIndex } from './yearsStore';

describe('latestYearIndex', () => {
  it('choisit la dernière année qui a une date de rentrée', () => {
    expect(
      latestYearIndex([
        { startDate: '2024-09-02' },
        { startDate: '2025-09-01' },
        { startDate: null },
      ]),
    ).toBe(1);
  });

  it('choisit la dernière année si aucune n’a de date de rentrée', () => {
    expect(latestYearIndex([{ startDate: null }, {}])).toBe(1);
  });

  it('vaut -1 sans année', () => {
    expect(latestYearIndex([])).toBe(-1);
  });
});
