import { describe, expect, it } from 'vitest';
import { buildGridTemplateColumns, MIN_DAY_WIDTH, MIN_EVENT_WIDTH } from './gridColumns';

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
