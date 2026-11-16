import { themeColors } from '@/css/theme';

/** Une ligne de statistique telle que la page Statistiques l'affiche (« R52 : 12,5 h »). */
export interface StatRow {
  label: string;
  total_hours: number;
}

/** Couleurs pastel de la maquette : le rose de l'application en tête. */
export const STATS_PALETTE = ['#f9a8d4', '#93c5fd', '#fde68a', '#99f6e4', '#c4b5fd', '#fdba74'];
export const STATS_BAR_COLOR = '#93c5fd';
/** Le rose des évaluations de l'emploi du temps. */
export const STATS_EVALUATION_COLOR = themeColors.course.evaluation;

/** Sigle d'un type de cours sans accent ni casse : « SAÉ » et « sae » donnent « SAE ». */
const courseTypeKey = (label: string): string =>
  label.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

/** Couleurs des types de cours quand l'API ne les donne pas : celles du thème. */
const DEFAULT_COURSE_COLORS: Record<string, string> = {
  CM: themeColors.course.cm,
  TD: themeColors.course.td,
  TP: themeColors.course.tp,
  SAE: themeColors.course.sae,
};

/**
 * Couleur d'un type de cours dans les graphiques : la même que dans l'emploi du temps, c'est-à-dire
 * celle réglée dans l'application (`/course-type-styles`, par sigle), sinon celle du thème.
 * « SAÉ » et « sae » désignent le type SAE.
 */
export function courseTypeColor(label: string, colors: Record<string, string> = {}): string {
  const key = courseTypeKey(label);
  return colors[key] ?? DEFAULT_COURSE_COLORS[key] ?? '#e5e7eb';
}

const labelCollator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
const COURSE_TYPE_ORDER = ['CM', 'TD', 'TP', 'SAE'];

/**
 * Lignes dans un ordre fixe, quel que soit le filtre : l'API les rend par volume d'heures, et un
 * graphique dont les parts changent de place recolore tout au lieu de simplement se redimensionner.
 * Types de cours : CM, TD, TP, SAÉ, puis les autres ; ailleurs, l'ordre des libellés (BUT1, BUT2…).
 */
export function sortCourseTypes<T extends StatRow>(rows: T[]): T[] {
  const rank = (row: T) => {
    const index = COURSE_TYPE_ORDER.indexOf(courseTypeKey(row.label));
    return index === -1 ? COURSE_TYPE_ORDER.length : index;
  };
  return [...rows].sort((a, b) => rank(a) - rank(b) || labelCollator.compare(a.label, b.label));
}

export function sortByLabel<T extends StatRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => labelCollator.compare(a.label, b.label));
}

export const statsTotal = (rows: StatRow[]): number =>
  Math.round(rows.reduce((sum, row) => sum + row.total_hours, 0) * 10) / 10;

/** Part en pourcentage, à la française : « 12,5 % », « — » quand le total est nul. */
export const formatShare = (value: number, total: number): string =>
  total > 0
    ? `${((value / total) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
    : '—';

/**
 * Indicateurs en tête de page, calculés sur ce que l'API rend déjà (pas de requête en plus) :
 * heures placées (somme des types de cours) et part des évaluations.
 */
export function statsKpis(
  courseTypes: StatRow[],
  evaluations: StatRow[],
): { hours: number; evaluationShare: string } {
  const hours = statsTotal(courseTypes);
  const evaluation = evaluations.find((row) => row.label === 'Évaluation')?.total_hours ?? 0;
  return { hours, evaluationShare: formatShare(evaluation, statsTotal(evaluations)) };
}
