import { describe, expect, it } from 'vitest';
import {
  finishedDurationSeconds,
  formatElapsed,
  promoTimeLabel,
  runningPromoLine,
  type PromoGenerationProgress,
} from './generationProgress';

const promo = (over: Partial<PromoGenerationProgress>): PromoGenerationProgress => ({
  id: 1,
  label: 'BUT1',
  status: 'PENDING',
  runningSince: null,
  durationSeconds: null,
  ...over,
});

describe('formatElapsed', () => {
  it('écrit les minutes et les secondes sur deux chiffres', () => {
    expect(formatElapsed(0)).toBe('0:00');
    expect(formatElapsed(25.9)).toBe('0:25');
    expect(formatElapsed(90)).toBe('1:30');
    expect(formatElapsed(605)).toBe('10:05');
  });

  it('ne descend jamais sous zéro', () => {
    expect(formatElapsed(-3)).toBe('0:00');
  });
});

describe('finishedDurationSeconds', () => {
  it('prend les heures du serveur quand elles sont là', () => {
    expect(
      finishedDurationSeconds(
        { startedAt: '2026-11-25T10:00:00.000Z', finishedAt: '2026-11-25T10:00:42.000Z' },
        null,
        0,
      ),
    ).toBe(42);
  });

  it('retombe sur le premier relevé « en calcul » sans heure de début', () => {
    expect(finishedDurationSeconds({ startedAt: null, finishedAt: null }, 1_000, 31_000)).toBe(30);
  });

  it('ne donne rien sans aucune heure', () => {
    expect(finishedDurationSeconds({ startedAt: null, finishedAt: null }, null, 31_000)).toBeNull();
  });
});

describe('promoTimeLabel', () => {
  it('compte depuis le premier relevé pour une promotion en calcul', () => {
    expect(promoTimeLabel(promo({ status: 'RUNNING', runningSince: 10_000 }), 35_000)).toBe(
      'depuis 0:25',
    );
  });

  it('garde la durée d’une promotion prête', () => {
    expect(promoTimeLabel(promo({ status: 'DONE', durationSeconds: 42 }), 0)).toBe('en 0:42');
  });

  it("n'affiche rien pour une promotion en attente ou en échec", () => {
    expect(promoTimeLabel(promo({ status: 'PENDING' }), 0)).toBeNull();
    expect(promoTimeLabel(promo({ status: 'FAILED', durationSeconds: 12 }), 0)).toBeNull();
  });
});

describe('runningPromoLine', () => {
  it('nomme la promotion en calcul et rappelle la limite du solveur', () => {
    const promos = [
      promo({ id: 1, label: 'BUT1', status: 'DONE', durationSeconds: 40 }),
      promo({ id: 2, label: 'BUT2', status: 'RUNNING', runningSince: 0 }),
      promo({ id: 3, label: 'BUT3' }),
    ];
    expect(runningPromoLine(promos, 25_000)).toBe(
      'BUT2 en calcul depuis 0:25 · recherche limitée à 1:30 par promotion, préparation des données en plus',
    );
  });

  it('reste vide quand aucune promotion ne calcule', () => {
    expect(runningPromoLine([promo({ status: 'PENDING' })], 0)).toBe('');
  });
});
