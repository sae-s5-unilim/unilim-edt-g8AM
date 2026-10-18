import { describe, expect, it } from 'vitest';
import { EDGE_PX, MAX_SPEED_PX, scrollSpeed } from './useDragAutoScroll';

// Une fenêtre de 800 px de haut : zone du haut de 0 à 100, zone du bas de 700 à 800.
const speed = (pointer: number) => scrollSpeed(pointer, 0, 800);

describe('scrollSpeed', () => {
  it('ne défile pas au milieu de la fenêtre', () => {
    expect(speed(400)).toBe(0);
    expect(speed(EDGE_PX + 1)).toBe(0);
    expect(speed(800 - EDGE_PX - 1)).toBe(0);
  });

  it('ne défile pas pile à la limite de la zone', () => {
    expect(speed(EDGE_PX)).toBe(0);
    expect(speed(800 - EDGE_PX)).toBe(0);
  });

  it('défile vers le haut près du haut, vers le bas près du bas', () => {
    expect(speed(50)).toBeLessThan(0);
    expect(speed(750)).toBeGreaterThan(0);
  });

  it('va plus vite à mesure que le curseur approche du bord', () => {
    expect(Math.abs(speed(20))).toBeGreaterThan(Math.abs(speed(60)));
    expect(speed(780)).toBeGreaterThan(speed(740));
  });

  it('atteint la vitesse maximale au bord, sans la dépasser au-delà', () => {
    expect(speed(0)).toBe(-MAX_SPEED_PX);
    expect(speed(800)).toBe(MAX_SPEED_PX);
    expect(speed(-40)).toBe(-MAX_SPEED_PX);
    expect(speed(900)).toBe(MAX_SPEED_PX);
  });

  it('est symétrique entre le haut et le bas', () => {
    expect(speed(30)).toBe(-speed(800 - 30));
  });

  it("tient compte d'un conteneur qui ne commence pas en haut de la fenêtre", () => {
    // Conteneur de 200 à 700 : sa zone du haut commence à 200.
    expect(scrollSpeed(250, 200, 700)).toBeLessThan(0);
    expect(scrollSpeed(100, 200, 700)).toBe(-MAX_SPEED_PX);
    expect(scrollSpeed(450, 200, 700)).toBe(0);
  });

  it('choisit le bord le plus proche quand le conteneur est plus petit que deux zones', () => {
    // 120 px de haut : les deux zones se chevauchent.
    expect(scrollSpeed(30, 0, 120)).toBeLessThan(0);
    expect(scrollSpeed(90, 0, 120)).toBeGreaterThan(0);
  });
});
