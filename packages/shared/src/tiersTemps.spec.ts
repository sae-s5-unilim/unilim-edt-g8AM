import { describe, expect, it } from 'vitest';
import { dureeReservee, dureeTiersTemps } from './tiersTemps.js';

describe('dureeTiersTemps', () => {
  it('ajoute un tiers de temps : 1h30 -> 2h', () => {
    expect(dureeTiersTemps(90)).toBe(120);
  });

  it('ajoute un tiers de temps même quand le résultat ne tombe pas sur la grille : 1h -> 1h20', () => {
    expect(dureeTiersTemps(60)).toBe(80);
  });
});

describe('dureeReservee', () => {
  it("n'ajoute rien pour un cours qui n'est pas une évaluation", () => {
    expect(dureeReservee(60, false)).toBe(60);
  });

  it('reprend la durée tiers temps telle quelle quand elle tombe déjà sur la grille', () => {
    expect(dureeReservee(90, true)).toBe(120);
  });

  it('arrondit au multiple de 30 supérieur quand la durée tiers temps ne tombe pas sur la grille', () => {
    // 1h -> 1h20 de tiers temps, réservé jusqu'à 1h30 (jamais moins que le tiers temps dû)
    expect(dureeReservee(60, true)).toBe(90);
  });

  it('ne réserve jamais moins que la durée tiers temps exacte', () => {
    const duree = 60;
    expect(dureeReservee(duree, true)).toBeGreaterThanOrEqual(dureeTiersTemps(duree));
  });
});
