import { describe, expect, it } from 'vitest';
import { centeredStart, snapStart } from './dropSnap';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

describe('centeredStart', () => {
  it('place le milieu du cours sous le pointeur, calé sur la demi-heure', () => {
    // Pointeur à 9 h 10 pour un cours de 2 h : début à 8 h 10, arrondi à 8 h
    expect(centeredStart(h(9, 10), 120)).toBe(h(8));
    expect(centeredStart(h(10, 20), 90)).toBe(h(9, 30));
  });

  it('reste dans la grille', () => {
    expect(centeredStart(h(8), 120)).toBe(h(8));
    expect(centeredStart(h(20), 60)).toBe(h(19, 30));
  });
});

describe('snapStart', () => {
  // R1.05 (TD, 2 h) en S3 : un seul début possible le mardi, 17 h 30
  const tuesday = [h(17, 30)];

  it('se cale sur un début possible quand le pointeur est dans la place du cours', () => {
    expect(snapStart(tuesday, 120, h(18, 45))).toBe(h(17, 30));
  });

  it('se cale jusqu’à une heure hors de la place du cours, pas au-delà', () => {
    // La place du cours va de 17 h 30 à 19 h 30
    expect(snapStart(tuesday, 120, h(16, 40))).toBe(h(17, 30));
    expect(snapStart(tuesday, 120, h(16, 20))).toBeNull();
  });

  it('choisit le début le plus proche du début visé', () => {
    const thursday = [h(15, 30), h(16), h(16, 30), h(17), h(17, 30)];
    expect(snapStart(thursday, 120, h(17, 40))).toBe(h(16, 30));
    expect(snapStart(thursday, 120, h(19))).toBe(h(17, 30));
  });

  it('refuse un jour sans début possible', () => {
    expect(snapStart([], 120, h(10))).toBeNull();
  });
});
