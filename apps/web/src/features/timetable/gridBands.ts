/**
 * Bandes de groupes et traits des deux grilles de l'emploi du temps, pour qu'on distingue d'un coup
 * d'œil les groupes et les sous-groupes d'une promotion.
 *
 * Une « feuille » est une ligne (vue horizontale) ou une colonne (vue verticale) de la grille : un
 * sous-groupe, ou un groupe qui n'en a pas. Les feuilles d'un même groupe forment une bande ; une
 * bande sur deux est teintée, et la seconde feuille d'une bande est un ton plus clair.
 */

import { themeColors } from '@/css/theme';
import type { GroupRow } from '@/types/models/edt';

/** Feuilles d'une promotion, dans l'ordre de la page ; les groupes si aucun n'est une feuille. */
export function leafRows(rows: GroupRow[] | undefined): GroupRow[] {
  if (!rows || rows.length === 0) return [];
  const leaves = rows.filter((row) => {
    if (row.type === 'subgroup') return true;
    if (row.type === 'group') {
      return !rows.some((child) => child.type === 'subgroup' && child.name.startsWith(row.name));
    }
    return false;
  });
  return leaves.length > 0 ? leaves : rows.filter((row) => row.type === 'group');
}

/** Trait au début d'une feuille : aucun pour la première, de groupe ou de sous-groupe ensuite. */
export type LeafEdge = 'none' | 'group' | 'subgroup';

export interface BandLeaf {
  id: string;
  /** Rang de la feuille dans la grille. */
  index: number;
  /** « A », « B »… ; vide quand la feuille est le groupe lui-même. */
  label: string;
  background: string;
  edge: LeafEdge;
}

export interface GroupBand {
  /** Nom du groupe, écrit une fois pour toutes ses feuilles. */
  name: string;
  tinted: boolean;
  labelBackground: string;
  /** Les feuilles portent une étiquette (« A », « B ») à côté du nom du groupe. */
  hasLeafLabels: boolean;
  leaves: BandLeaf[];
}

/** Groupe d'une feuille : le groupe dont le nom commence le sien (le plus long), sinon elle-même. */
function parentName(leaf: GroupRow, groups: GroupRow[]): string {
  if (leaf.type !== 'subgroup') return leaf.name;
  const parents = groups.filter((group) => leaf.name.startsWith(group.name));
  if (parents.length === 0) return leaf.name;
  return parents.reduce((longest, group) =>
    group.name.length > longest.name.length ? group : longest,
  ).name;
}

/** Bandes de la promotion, une par groupe, avec leurs feuilles dans l'ordre de la grille. */
export function groupBands(rows: GroupRow[] | undefined): GroupBand[] {
  const groups = (rows ?? []).filter((row) => row.type === 'group');
  const { band } = themeColors.grid;
  const bands: GroupBand[] = [];

  leafRows(rows).forEach((leaf, index) => {
    const name = parentName(leaf, groups);
    let current = bands.at(-1);
    if (current?.name !== name) {
      const tinted = bands.length % 2 === 1;
      current = {
        name,
        tinted,
        labelBackground: tinted ? band.tintedLabel : band.plainLabel,
        hasLeafLabels: false,
        leaves: [],
      };
      bands.push(current);
    }
    const label = leaf.name === name ? '' : leaf.name.slice(name.length) || leaf.name;
    const shades = current.tinted ? [band.tinted, band.tintedLight] : [band.plain, band.plainLight];
    const background = shades[current.leaves.length % 2];
    let edge: LeafEdge = 'subgroup';
    if (index === 0) edge = 'none';
    else if (current.leaves.length === 0) edge = 'group';
    current.leaves.push({ id: leaf.id, index, label, background, edge });
    current.hasLeafLabels ||= label !== '';
  });

  return bands;
}

/** Couleurs des traits, en variables CSS posées sur chaque grille. */
export const gridLineVars: Record<string, string> = {
  '--grid-line-day': themeColors.grid.line.day,
  '--grid-line-group': themeColors.grid.line.group,
  '--grid-line-subgroup': themeColors.grid.line.subgroup,
  '--grid-line-hour': themeColors.grid.line.hour,
  '--grid-line-half-hour': themeColors.grid.line.halfHour,
};

/**
 * Motif des traits d'heures, répété sur la grille : un trait continu à l'heure pleine, des tirets à
 * la demi-heure. `slotSize` est la taille d'une demi-heure, en largeur (vue horizontale) ou en
 * hauteur (vue verticale).
 */
export function hourLinesStyle(
  slotSize: number,
  direction: 'horizontal' | 'vertical',
): Record<string, string> {
  const { hour, halfHour } = themeColors.grid.line;
  const period = slotSize * 2;
  const dash = 4;
  const svg =
    direction === 'horizontal'
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="${period}" height="${dash * 2}">` +
        `<rect x="0" y="0" width="1" height="${dash * 2}" fill="${hour}"/>` +
        `<rect x="${slotSize}" y="0" width="1" height="${dash}" fill="${halfHour}"/></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="${dash * 2}" height="${period}">` +
        `<rect x="0" y="0" width="${dash * 2}" height="1" fill="${hour}"/>` +
        `<rect x="0" y="${slotSize}" width="${dash}" height="1" fill="${halfHour}"/></svg>`;
  return {
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    backgroundSize:
      direction === 'horizontal' ? `${period}px ${dash * 2}px` : `${dash * 2}px ${period}px`,
  };
}
