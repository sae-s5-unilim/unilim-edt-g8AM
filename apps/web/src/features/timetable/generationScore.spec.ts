import { describe, expect, it } from 'vitest';
import { otherRulesScore, scoreLabel } from './generationScore';

describe('otherRulesScore', () => {
  it('rend ce qui manque au détail pour faire le total', () => {
    const scores = [650, 100, 756, 72, 35, 16].map((score) => ({ score }));
    expect(otherRulesScore(3609, scores)).toBe(1980);
  });

  it('rend 0 quand le détail explique tout, ou sans score global', () => {
    expect(otherRulesScore(100, [{ score: 100 }])).toBe(0);
    expect(otherRulesScore(null, [{ score: 100 }])).toBe(0);
  });
});

describe('scoreLabel', () => {
  it.each([
    [0, '✓ 0'],
    [100, '+100'],
    [-50, '−50'],
  ])('%i -> %s', (score, label) => {
    expect(scoreLabel(score)).toBe(label);
  });
});
