import { describe, expect, it } from 'vitest';
import { clampToViewport } from './popoverPosition';

const viewport = { width: 1000, height: 700 };
const size = { width: 300, height: 200 };

describe('clampToViewport', () => {
  it('garde le point cliqué quand la bulle tient', () => {
    expect(clampToViewport({ x: 100, y: 120 }, size, viewport)).toEqual({ left: 100, top: 120 });
  });

  it('ramène la bulle dans la fenêtre près du bord droit et du bas', () => {
    expect(clampToViewport({ x: 950, y: 690 }, size, viewport)).toEqual({ left: 692, top: 492 });
  });

  it('respecte la marge près du bord haut et gauche', () => {
    expect(clampToViewport({ x: -20, y: 0 }, size, viewport)).toEqual({ left: 8, top: 8 });
  });
});
