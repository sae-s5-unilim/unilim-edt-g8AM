import { describe, expect, it } from 'vitest';
import {
  buildGridTemplateColumns,
  COMPACT_MIN_DAY_WIDTH,
  COMPACT_MIN_EVENT_WIDTH,
  MIN_DAY_WIDTH,
  MIN_EVENT_WIDTH,
} from './gridColumns';

const widths = (template: string) =>
  [...template.matchAll(/minmax\((\d+)px, 1fr\)/g)].map((match) => Number(match[1]));

describe('buildGridTemplateColumns', () => {
  it('commence par la colonne des heures', () => {
    expect(buildGridTemplateColumns([1, 1]).startsWith('56px ')).toBe(true);
  });

  it('donne la même largeur à tous les jours', () => {
    const days = widths(buildGridTemplateColumns([1, 3, 2, 1, 1, 1]));
    expect(days).toHaveLength(6);
    expect(new Set(days).size).toBe(1);
  });

  it('prend la largeur du jour le plus chargé', () => {
    const [width] = widths(buildGridTemplateColumns([1, 4, 2]));
    expect(width).toBe(4 * MIN_EVENT_WIDTH);
  });

  it('garde la largeur minimale d’un jour quand il y a peu de cours en parallèle', () => {
    const [width] = widths(buildGridTemplateColumns([1, 1, 1]));
    expect(width).toBe(MIN_DAY_WIDTH);
  });

  it('ne plante pas sans aucun jour', () => {
    expect(buildGridTemplateColumns([])).toBe('56px ');
  });
});

describe('buildGridTemplateColumns en vue compacte', () => {
  const fixed = (template: string) =>
    template
      .split(' ')
      .slice(1)
      .map((width) => Number(width.replace('px', '')));

  it('donne aux jours une largeur fixe, sans s’étirer sur l’écran', () => {
    const template = buildGridTemplateColumns([1, 1, 1], true);
    expect(template).not.toContain('1fr');
    expect(fixed(template)).toEqual([
      COMPACT_MIN_DAY_WIDTH,
      COMPACT_MIN_DAY_WIDTH,
      COMPACT_MIN_DAY_WIDTH,
    ]);
  });

  it('est plus étroite que la vue normale', () => {
    expect(COMPACT_MIN_DAY_WIDTH).toBeLessThan(MIN_DAY_WIDTH);
    expect(COMPACT_MIN_EVENT_WIDTH).toBeLessThan(MIN_EVENT_WIDTH);
  });

  it('élargit tous les jours selon le jour le plus chargé', () => {
    expect(fixed(buildGridTemplateColumns([1, 3, 2], true))).toEqual([
      3 * COMPACT_MIN_EVENT_WIDTH,
      3 * COMPACT_MIN_EVENT_WIDTH,
      3 * COMPACT_MIN_EVENT_WIDTH,
    ]);
  });
});
