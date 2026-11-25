import { describe, expect, it } from 'vitest';
import {
  extraFromShown,
  extraTimeFieldError,
  extraTimeSummary,
  formatMinutes,
  minutesFromHours,
  shownDuration,
} from './extraTime';

describe('formatMinutes', () => {
  it('écrit les minutes, les heures, ou les deux', () => {
    expect(formatMinutes(40)).toBe('40 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(67)).toBe('1 h 07');
  });
});

describe('shownDuration', () => {
  it('compris : la durée des étudiants sans tiers temps', () => {
    expect(shownDuration(120, true, null)).toBe(90);
    expect(shownDuration(90, true, null)).toBe(67);
  });

  it('ajouté : la durée des étudiants avec tiers temps', () => {
    expect(shownDuration(120, false, null)).toBe(160);
    expect(shownDuration(120, false, 20)).toBe(140);
  });
});

describe('extraFromShown', () => {
  it('revient au calcul quand la durée tapée est celle calculée', () => {
    expect(extraFromShown(120, true, 90)).toBeNull();
    expect(extraFromShown(120, false, 160)).toBeNull();
  });

  it('garde la différence avec la durée du cours sinon', () => {
    expect(extraFromShown(120, true, 100)).toBe(20);
    expect(extraFromShown(120, false, 150)).toBe(30);
  });

  it('rend une saisie impossible telle quelle, pour que la vérification la refuse', () => {
    expect(extraFromShown(120, true, 130)).toBe(-10);
  });
});

describe('extraTimeSummary', () => {
  it('décrit un tiers temps compris', () => {
    expect(
      extraTimeSummary(120, {
        isEvaluation: true,
        isExtraTimeIncluded: true,
        extraTimeMinutes: null,
      }),
    ).toBe('Évaluation, tiers temps compris : 1 h 30 sans tiers temps, 2 h réservées');
  });

  it('décrit un tiers temps ajouté, arrondi à la demi-heure pour la réservation', () => {
    expect(
      extraTimeSummary(120, {
        isEvaluation: true,
        isExtraTimeIncluded: false,
        extraTimeMinutes: null,
      }),
    ).toBe('Évaluation, tiers temps ajouté : 2 h 40 avec tiers temps, 3 h réservées');
  });
});

describe('minutesFromHours', () => {
  it('lit le champ « Heures », avec un point ou une virgule', () => {
    expect(minutesFromHours('1.5')).toBe(90);
    expect(minutesFromHours('1,5')).toBe(90);
    expect(minutesFromHours(2)).toBe(120);
  });

  it('rend 0 pour un champ vide ou illisible', () => {
    expect(minutesFromHours('')).toBe(0);
    expect(minutesFromHours('abc')).toBe(0);
    expect(minutesFromHours(null)).toBe(0);
  });
});

describe('extraTimeFieldError', () => {
  it('accepte le calcul et une saisie qui tient dans l’évaluation', () => {
    expect(extraTimeFieldError(120, true, null)).toBeNull();
    expect(extraTimeFieldError(120, true, 45)).toBeNull();
    expect(extraTimeFieldError(120, false, 30)).toBeNull();
  });

  it('parle de la durée sans tiers temps quand il est compris', () => {
    expect(extraTimeFieldError(120, true, 0)).toBe(
      'La durée sans tiers temps doit être plus courte que 2 h.',
    );
    expect(extraTimeFieldError(120, true, 120)).toBe(
      'La durée sans tiers temps doit être d’au moins une minute.',
    );
  });

  it('parle de la durée avec tiers temps quand il s’ajoute', () => {
    expect(extraTimeFieldError(120, false, 0)).toBe(
      'La durée avec tiers temps doit être plus longue que 2 h.',
    );
    expect(extraTimeFieldError(120, false, 121)).toBe(
      'La durée avec tiers temps ne peut pas dépasser 4 h.',
    );
  });
});
