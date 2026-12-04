/**
 * Part du score global que le détail par préférence n'explique pas : les règles sans carte à elles
 * (cours non placés, pause déjeuner, équilibre entre les groupes…). Avec elle, le détail fait le total.
 */
export function otherRulesScore(total: number | null, scores: { score: number }[]): number {
  if (total === null) return 0;
  return Math.round(total - scores.reduce((sum, { score }) => sum + score, 0));
}

/** « ✓ 0 », « +100 », « −50 » (un score négatif est un bonus). */
export function scoreLabel(score: number): string {
  if (score === 0) return '✓ 0';
  return score > 0 ? `+${score}` : `−${Math.abs(score)}`;
}
