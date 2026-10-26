/** Une ligne de statistique telle que la page Statistiques l'affiche (« R52 : 12,5 h »). */
export interface StatRow {
  label: string;
  total_hours: number;
}

/** Couleurs pastel de la maquette (#404) : le rose de l'application en tête. */
export const STATS_PALETTE = ['#f9a8d4', '#93c5fd', '#fde68a', '#99f6e4', '#c4b5fd', '#fdba74'];
export const STATS_BAR_COLOR = '#93c5fd';
export const STATS_EVALUATION_COLOR = '#f9a8d4';

export const statsTotal = (rows: StatRow[]): number =>
  Math.round(rows.reduce((sum, row) => sum + row.total_hours, 0) * 10) / 10;

/** Part en pourcentage, à la française : « 12,5 % », « — » quand le total est nul. */
export const formatShare = (value: number, total: number): string =>
  total > 0
    ? `${((value / total) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
    : '—';

/**
 * Indicateurs en tête de page, calculés sur ce que l'API rend déjà (pas de requête en plus) :
 * heures placées (somme des types de cours), part des évaluations, promotions concernées.
 */
export function statsKpis(
  courseTypes: StatRow[],
  evaluations: StatRow[],
  promotions: StatRow[],
): { hours: number; evaluationShare: string; promotions: number } {
  const hours = statsTotal(courseTypes);
  const evaluation = evaluations.find((row) => row.label === 'Évaluation')?.total_hours ?? 0;
  return {
    hours,
    evaluationShare: formatShare(evaluation, statsTotal(evaluations)),
    promotions: promotions.filter((row) => row.total_hours > 0).length,
  };
}
