import { describe, expect, it } from 'vitest';
import { pdfLayout } from './pdfLayout';

describe('pdfLayout', () => {
  it('garde une page A4 paysage pour une image de rapport proche', () => {
    const layout = pdfLayout(2970, 2100);
    expect(layout.page).toEqual([297, 210]);
    expect(layout.orientation).toBe('landscape');
  });

  it('adapte la page à une bande large et basse (promotion à peu de groupes)', () => {
    // Rapport 3,6 : sur A4 elle ne ferait que 80 mm de haut, au milieu d'une page de 210 mm
    const layout = pdfLayout(2760, 766);
    expect(layout.orientation).toBe('landscape');
    expect(layout.page[0]).toBe(297);
    expect(layout.page[1]).toBeLessThan(100);
  });

  it('adapte la page à une image presque carrée (groupe en vue verticale)', () => {
    const layout = pdfLayout(1588, 1504);
    expect(layout.orientation).toBe('landscape');
    expect(layout.page[0]).toBe(297);
    expect(layout.page[1]).toBeGreaterThan(210);
  });

  it('passe en portrait pour une image plus haute que large', () => {
    const layout = pdfLayout(1000, 2000);
    expect(layout.orientation).toBe('portrait');
    expect(layout.page[1]).toBe(297);
    expect(layout.page[0]).toBeLessThan(297);
  });

  it('remplit la page : l’image touche les marges sur au moins un axe', () => {
    for (const [w, h] of [
      [2760, 766],
      [1588, 1504],
      [4145, 2480],
      [2970, 2100],
      [1000, 2000],
    ] as const) {
      const { page, x, y, width, height } = pdfLayout(w, h);
      const horizontalFill = width / (page[0] - 10);
      const verticalFill = height / (page[1] - 10);
      expect(Math.max(horizontalFill, verticalFill)).toBeCloseTo(1, 1);
      expect(x).toBeGreaterThanOrEqual(5 - 1e-9);
      expect(y).toBeGreaterThanOrEqual(5 - 1e-9);
    }
  });

  it('garde le rapport largeur / hauteur de l’image', () => {
    const { width, height } = pdfLayout(2760, 766);
    expect(width / height).toBeCloseTo(2760 / 766, 5);
  });

  it('ne laisse pas de bande vide autour d’une image à rapport extrême', () => {
    const { page, height } = pdfLayout(2760, 766);
    // L'image occupe presque toute la hauteur de la page, marges comprises
    expect(height / page[1]).toBeGreaterThan(0.85);
  });
});
