import { describe, expect, it } from 'vitest';
import { themeColors } from '@/css/theme';
import type { GroupRow } from '@/types/models/edt';
import { groupBands, hourLinesStyle, leafRows } from './gridBands';

const row = (name: string, type: GroupRow['type']): GroupRow => ({
  id: `${type}-${name}`,
  name,
  type,
});

// Ordre de la page EDT pour le BUT1 et le BUT3.
const BUT1 = [
  row('BUT1', 'promotion'),
  ...['G1', 'G2', 'G3'].flatMap((g) => [
    row(g, 'group'),
    row(`${g}A`, 'subgroup'),
    row(`${g}B`, 'subgroup'),
  ]),
];
const BUT3 = [
  row('BUT3', 'promotion'),
  row('G7', 'group'),
  row('G7A', 'subgroup'),
  row('G7B', 'subgroup'),
  row('G8', 'group'),
  row('G8A', 'subgroup'),
];

describe('leafRows', () => {
  it('garde les sous-groupes et les groupes sans sous-groupe', () => {
    const rows = [
      row('P', 'promotion'),
      row('G1', 'group'),
      row('G1A', 'subgroup'),
      row('G2', 'group'),
    ];
    expect(leafRows(rows).map((r) => r.name)).toEqual(['G1A', 'G2']);
  });

  it('ne rend rien sans promotion choisie', () => {
    expect(leafRows([])).toEqual([]);
    expect(leafRows(undefined)).toEqual([]);
  });
});

describe('groupBands', () => {
  const { band } = themeColors.grid;

  it('fait une bande par groupe, une sur deux teintée', () => {
    const bands = groupBands(BUT1);
    expect(bands.map((b) => [b.name, b.tinted])).toEqual([
      ['G1', false],
      ['G2', true],
      ['G3', false],
    ]);
    expect(bands[1]?.labelBackground).toBe(band.tintedLabel);
  });

  it('nomme les sous-groupes par leur lettre, le second un ton plus clair', () => {
    const [, g2] = groupBands(BUT1);
    expect(g2?.leaves.map((l) => [l.label, l.index, l.background])).toEqual([
      ['A', 2, band.tinted],
      ['B', 3, band.tintedLight],
    ]);
  });

  it('marque le trait de groupe au début de chaque bande, sauf la première', () => {
    const edges = groupBands(BUT1).flatMap((b) => b.leaves.map((l) => l.edge));
    expect(edges).toEqual(['none', 'subgroup', 'group', 'subgroup', 'group', 'subgroup']);
  });

  it("garde une bande d'une seule ligne pour un groupe à un seul sous-groupe", () => {
    const [, g8] = groupBands(BUT3);
    expect(g8?.name).toBe('G8');
    expect(g8?.leaves.map((l) => l.label)).toEqual(['A']);
  });

  it("n'écrit pas de lettre pour un groupe sans sous-groupe", () => {
    const [g1] = groupBands([row('P', 'promotion'), row('G1', 'group'), row('G2', 'group')]);
    expect(g1?.hasLeafLabels).toBe(false);
    expect(g1?.leaves[0]?.label).toBe('');
  });
});

describe('hourLinesStyle', () => {
  it('répète le motif toutes les heures, dans le sens de la grille', () => {
    expect(hourLinesStyle(40, 'horizontal').backgroundSize).toBe('80px 8px');
    expect(hourLinesStyle(22, 'vertical').backgroundSize).toBe('8px 44px');
  });
});
