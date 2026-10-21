import { describe, expect, it } from 'vitest';
import { formatHours, hoursTooltip, sumHours } from './hoursFormat';

describe('formatHours', () => {
  it('écrit une décimale, avec une virgule et l’unité', () => {
    expect(formatHours(12)).toBe('12,0 h');
    expect(formatHours(1.5)).toBe('1,5 h');
    expect(formatHours(0)).toBe('0,0 h');
  });

  it('traite une valeur illisible comme zéro', () => {
    expect(formatHours(Number.NaN)).toBe('0,0 h');
  });
});

describe('sumHours', () => {
  it('additionne les heures des créneaux', () => {
    expect(sumHours([{ hours: 1.5 }, { hours: 2 }, { hours: '0.5' }])).toBe(4);
  });

  it('ignore ce qui n’est pas un nombre', () => {
    expect(sumHours([{ hours: 2 }, { hours: 'abc' }, { hours: null }, {}])).toBe(2);
  });

  it('vaut zéro sans créneau', () => {
    expect(sumHours(undefined)).toBe(0);
    expect(sumHours([])).toBe(0);
  });
});

describe('hoursTooltip', () => {
  it('nomme le groupe quand on le connaît', () => {
    expect(hoursTooltip('BUT1', 12)).toBe('BUT1 : 12,0 h prévues');
  });

  it('se contente des heures sans nom', () => {
    expect(hoursTooltip(null, 1.5)).toBe('1,5 h prévues');
  });
});
