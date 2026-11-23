import { describe, expect, it } from 'vitest';
import { hoursError, minutesError } from './durationError';

describe('minutesError', () => {
  it('accepte les tranches de 30 minutes', () => {
    expect(minutesError(30)).toBeNull();
    expect(minutesError(180)).toBeNull();
    expect(minutesError('90')).toBeNull();
  });

  it('propose les deux durées valables qui encadrent la saisie', () => {
    expect(minutesError(160)).toBe(
      "160 min n'est pas possible : la durée va de 30 en 30 minutes. Choisissez 150 ou 180 min.",
    );
  });

  it('ne propose que 30 min sous la première tranche', () => {
    expect(minutesError(20)).toBe(
      "20 min n'est pas possible : la durée va de 30 en 30 minutes. Choisissez 30 min.",
    );
  });

  it('demande une durée quand le champ est vide, nul ou illisible', () => {
    const message = 'Indiquez une durée en minutes : 30, 60, 90…';
    expect(minutesError('')).toBe(message);
    expect(minutesError(0)).toBe(message);
    expect(minutesError(-30)).toBe(message);
    expect(minutesError('abc')).toBe(message);
  });
});

describe('hoursError', () => {
  it('accepte les demi-heures', () => {
    expect(hoursError(0.5)).toBeNull();
    expect(hoursError('1.5')).toBeNull();
    expect(hoursError(11.5, 11.5)).toBeNull();
  });

  it('propose les deux valeurs valables, écrites à la française', () => {
    expect(hoursError(1.4)).toBe(
      "1,4 h n'est pas possible : les heures vont de demi-heure en demi-heure. Choisissez 1 h ou 1,5 h.",
    );
  });

  it('ne propose que 0,5 h sous la première demi-heure', () => {
    expect(hoursError(0.2)).toBe(
      "0,2 h n'est pas possible : les heures vont de demi-heure en demi-heure. Choisissez 0,5 h.",
    );
  });

  it('refuse une valeur au-delà du maximum', () => {
    expect(hoursError(12, 11.5)).toBe('12 h dépasse le maximum de 11,5 h pour un créneau.');
  });

  it('demande un nombre d’heures quand le champ est vide ou nul', () => {
    expect(hoursError('')).toBe('Indiquez un nombre d’heures : 0,5 ; 1 ; 1,5…');
    expect(hoursError(0)).toBe('Indiquez un nombre d’heures : 0,5 ; 1 ; 1,5…');
  });
});
