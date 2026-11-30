import { describe, expect, it } from 'vitest';
import {
  TIERS_TEMPS_AJOUTE_TROP_LONG,
  TIERS_TEMPS_COMPRIS_TROP_LONG,
  TIERS_TEMPS_VIDE,
  dureeAvecTiersTemps,
  dureeReservee,
  dureeSansTiersTemps,
  dureeTiersTemps,
  erreurTiersTemps,
  minutesTiersTemps,
  tiersTempsCalcule,
  type CoursTiersTemps,
} from './tiersTemps.js';

const ajoute: CoursTiersTemps = {
  isEvaluation: true,
  isExtraTimeIncluded: false,
  extraTimeMinutes: null,
};
const compris: CoursTiersTemps = {
  isEvaluation: true,
  isExtraTimeIncluded: true,
  extraTimeMinutes: null,
};
const ordinaire: CoursTiersTemps = {
  isEvaluation: false,
  isExtraTimeIncluded: false,
  extraTimeMinutes: null,
};

describe('dureeTiersTemps', () => {
  it('ajoute un tiers de temps : 1h30 -> 2h', () => {
    expect(dureeTiersTemps(90)).toBe(120);
  });

  it('ajoute un tiers de temps même quand le résultat ne tombe pas sur la grille : 1h -> 1h20', () => {
    expect(dureeTiersTemps(60)).toBe(80);
  });
});

describe('tiersTempsCalcule', () => {
  it('ajouté : un tiers de la durée', () => {
    expect(tiersTempsCalcule(120, false)).toBe(40);
  });

  it('compris : un quart de la durée quand il tombe juste (2h -> 1h30 sans tiers temps)', () => {
    expect(tiersTempsCalcule(120, true)).toBe(30);
  });

  it('compris : la durée normale est arrondie à la minute inférieure (1h30 -> 1h07)', () => {
    expect(tiersTempsCalcule(90, true)).toBe(23);
  });
});

describe('durées avec et sans tiers temps', () => {
  it('ajouté : la durée saisie vaut sans tiers temps, le tiers temps vient en plus', () => {
    expect(dureeSansTiersTemps(120, ajoute)).toBe(120);
    expect(dureeAvecTiersTemps(120, ajoute)).toBe(160);
  });

  it('compris : la durée saisie vaut avec tiers temps, les autres finissent plus tôt', () => {
    expect(dureeSansTiersTemps(120, compris)).toBe(90);
    expect(dureeAvecTiersTemps(120, compris)).toBe(120);
  });

  it('reprend le tiers temps saisi à la main', () => {
    expect(minutesTiersTemps(120, { ...ajoute, extraTimeMinutes: 20 })).toBe(20);
    expect(dureeAvecTiersTemps(120, { ...ajoute, extraTimeMinutes: 20 })).toBe(140);
    expect(dureeSansTiersTemps(90, { ...compris, extraTimeMinutes: 30 })).toBe(60);
  });

  it("ne touche pas à un cours qui n'est pas une évaluation", () => {
    expect(dureeSansTiersTemps(120, ordinaire)).toBe(120);
    expect(dureeAvecTiersTemps(120, ordinaire)).toBe(120);
  });
});

describe('dureeReservee', () => {
  it("n'ajoute rien pour un cours qui n'est pas une évaluation", () => {
    expect(dureeReservee(60, ordinaire)).toBe(60);
  });

  it('ajouté : reprend la durée tiers temps telle quelle quand elle tombe déjà sur la grille', () => {
    expect(dureeReservee(90, ajoute)).toBe(120);
  });

  it('ajouté : arrondit au multiple de 30 supérieur quand la durée tiers temps ne tombe pas sur la grille', () => {
    // 1h -> 1h20 de tiers temps, réservé jusqu'à 1h30 (jamais moins que le tiers temps dû)
    expect(dureeReservee(60, ajoute)).toBe(90);
  });

  it('ajouté : ne réserve jamais moins que la durée tiers temps exacte', () => {
    expect(dureeReservee(60, ajoute)).toBeGreaterThanOrEqual(dureeTiersTemps(60));
  });

  it('compris : réserve la durée saisie', () => {
    expect(dureeReservee(120, compris)).toBe(120);
    expect(dureeReservee(90, { ...compris, extraTimeMinutes: 45 })).toBe(90);
  });

  it('ajouté, saisi à la main : arrondit aussi à la demi-heure', () => {
    expect(dureeReservee(120, { ...ajoute, extraTimeMinutes: 20 })).toBe(150);
  });
});

describe('erreurTiersTemps', () => {
  it('accepte un tiers temps calculé ou une saisie raisonnable', () => {
    expect(erreurTiersTemps(120, compris)).toBeNull();
    expect(erreurTiersTemps(120, { ...compris, extraTimeMinutes: 45 })).toBeNull();
    expect(erreurTiersTemps(120, { ...ajoute, extraTimeMinutes: 120 })).toBeNull();
  });

  it('refuse un tiers temps compris qui prend toute la durée', () => {
    expect(erreurTiersTemps(120, { ...compris, extraTimeMinutes: 120 })).toBe(
      TIERS_TEMPS_COMPRIS_TROP_LONG,
    );
  });

  it("refuse un tiers temps ajouté plus long que l'évaluation", () => {
    expect(erreurTiersTemps(60, { ...ajoute, extraTimeMinutes: 61 })).toBe(
      TIERS_TEMPS_AJOUTE_TROP_LONG,
    );
  });

  it('refuse un tiers temps nul ou négatif', () => {
    expect(erreurTiersTemps(120, { ...compris, extraTimeMinutes: 0 })).toBe(TIERS_TEMPS_VIDE);
    expect(erreurTiersTemps(120, { ...ajoute, extraTimeMinutes: -10 })).toBe(TIERS_TEMPS_VIDE);
  });

  it("ignore la saisie d'un cours qui n'est pas une évaluation", () => {
    expect(erreurTiersTemps(60, { ...ordinaire, extraTimeMinutes: 500 })).toBeNull();
  });
});
