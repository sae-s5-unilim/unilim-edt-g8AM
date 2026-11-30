import { describe, expect, it } from 'vitest';
import { themeColors } from './theme';

function contrast(foreground: string, background: string): number {
  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
    const [r, g, b] = channels.map((c) =>
      c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  };
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

const WHITE = '#ffffff';
const AA = 4.5;

describe('couleurs de la maquette', () => {
  const { ink, brand, edit, success, danger, course, grid } = themeColors;

  it.each([
    ['texte sur le bouton principal', ink.DEFAULT, brand.DEFAULT],
    ['texte sur le bouton principal survolé', ink.DEFAULT, brand.hover],
    ['texte sur le bouton modifier', ink.DEFAULT, edit.DEFAULT],
    ['texte sur le bouton valider', ink.DEFAULT, success.DEFAULT],
    ['texte blanc sur le bouton danger', WHITE, danger.DEFAULT],
    ['rose foncé sur fond blanc', brand.ink, WHITE],
    ['rose foncé sur fond rose clair', brand.ink, brand.tint],
    ['texte secondaire sur fond blanc', ink.muted, WHITE],
    ['texte sur une carte CM', ink.DEFAULT, course.cm],
    ['texte sur une carte TD', ink.DEFAULT, course.td],
    ['texte sur une carte TP', ink.DEFAULT, course.tp],
    ['texte sur une carte SAÉ', ink.DEFAULT, course.sae],
    ['texte sur une carte d’évaluation', ink.DEFAULT, course.evaluation],
    ['étiquette de groupe sur fond blanc', ink.DEFAULT, grid.band.plainLabel],
    ['étiquette de groupe sur bande bleutée', ink.DEFAULT, grid.band.tintedLabel],
    ['étiquette de sous-groupe sur bande bleutée', ink.muted, grid.band.tinted],
  ])('%s reste lisible (AA)', (_label, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(AA);
  });

  it('le blanc sur le vert de connexion serait trop peu contrasté (d’où le texte foncé)', () => {
    expect(contrast(WHITE, success.DEFAULT)).toBeLessThan(AA);
  });
});
