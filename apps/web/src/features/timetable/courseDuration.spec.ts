import { describe, expect, it } from 'vitest';
import { durationLabel, formatDuration } from './courseDuration';

describe('formatDuration', () => {
  it('écrit les heures, les demi-heures et les durées courtes', () => {
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(90)).toBe('1 h 30');
    expect(formatDuration(30)).toBe('30 min');
  });
});

describe('durationLabel', () => {
  it('donne la durée seule pour un cours', () => {
    expect(durationLabel(120)).toBe('2 h');
  });

  it('ajoute la durée avec tiers temps pour une évaluation', () => {
    expect(durationLabel(120, true)).toBe('2 h (2 h 40 avec tiers temps)');
    expect(durationLabel(90, true)).toBe('1 h 30 (2 h avec tiers temps)');
  });
});
