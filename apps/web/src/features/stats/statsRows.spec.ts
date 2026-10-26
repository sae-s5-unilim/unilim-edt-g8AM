import { describe, expect, it } from 'vitest';
import { formatShare, statsKpis, statsTotal } from './statsRows';

describe('statistiques', () => {
  it('additionne et arrondit au dixième', () => {
    expect(
      statsTotal([
        { label: 'CM', total_hours: 10.25 },
        { label: 'TD', total_hours: 2 },
      ]),
    ).toBe(12.3);
  });

  it('écrit une part à la française, et rien quand le total est nul', () => {
    expect(formatShare(1, 8)).toBe('12,5 %');
    expect(formatShare(3, 0)).toBe('—');
  });

  it('calcule les indicateurs à partir des blocs déjà rendus par l’API', () => {
    const kpis = statsKpis(
      [
        { label: 'CM', total_hours: 30 },
        { label: 'TD', total_hours: 70 },
      ],
      [
        { label: 'Cours', total_hours: 90 },
        { label: 'Évaluation', total_hours: 10 },
      ],
      [
        { label: 'BUT1', total_hours: 60 },
        { label: 'BUT2', total_hours: 40 },
        { label: 'BUT3', total_hours: 0 },
      ],
    );
    expect(kpis).toEqual({ hours: 100, evaluationShare: '10 %', promotions: 2 });
  });
});
