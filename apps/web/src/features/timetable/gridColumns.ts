/**
 * Largeur minimale d'un cours, en pixels. Quand plusieurs groupes ont cours en même temps, leurs
 * cours se partagent la colonne du jour : sans plancher, une promotion entière donnait des
 * lamelles de quinze pixels où le texte s'empilait lettre par lettre (#181). La colonne s'élargit
 * donc avec le nombre de cours en parallèle, et la grille défile horizontalement si besoin.
 */
export const MIN_EVENT_WIDTH = 88;

/** Largeur minimale d'un jour, en pixels, même sans cours. */
export const MIN_DAY_WIDTH = 100;

/** Largeur de la colonne des heures, à gauche de la grille. */
const TIME_COLUMN_WIDTH = 56;

/**
 * Vue compacte : les jours ne s'étirent plus sur toute la largeur de l'écran, ils prennent une
 * largeur fixe et plus étroite, pour que la semaine se voie d'un coup d'œil en largeur aussi.
 */
export const COMPACT_MIN_EVENT_WIDTH = 64;
export const COMPACT_MIN_DAY_WIDTH = 80;

/**
 * Colonnes de la grille : l'heure à gauche, puis un jour par colonne.
 *
 * Tous les jours ont la même largeur, celle du jour le plus chargé (#240) : un jour qui a plusieurs
 * cours en parallèle ne devient plus plus large que les autres, mais ses cours restent lisibles.
 *
 * @param lanesByDay nombre maximal de cours en parallèle pour chaque jour affiché
 * @param compact vue compacte : jours de largeur fixe et plus étroits
 */
export function buildGridTemplateColumns(lanesByDay: number[], compact = false): string {
  const busiestDay = lanesByDay.reduce((most, lanes) => Math.max(most, lanes), 1);
  if (compact) {
    const dayWidth = Math.max(COMPACT_MIN_DAY_WIDTH, busiestDay * COMPACT_MIN_EVENT_WIDTH);
    return `${TIME_COLUMN_WIDTH}px ${lanesByDay.map(() => `${dayWidth}px`).join(' ')}`;
  }
  const dayWidth = Math.max(MIN_DAY_WIDTH, busiestDay * MIN_EVENT_WIDTH);
  return `${TIME_COLUMN_WIDTH}px ${lanesByDay.map(() => `minmax(${dayWidth}px, 1fr)`).join(' ')}`;
}
