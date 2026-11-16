/**
 * Durée accordée en tiers temps pour une évaluation : un tiers de temps en plus que la durée
 * normale (demande de Mme Poursat, #279). Rien n'est stocké en base : la durée tiers temps se
 * calcule à chaque fois à partir de `durationMinutes` et `isEvaluation`, elle ne s'enregistre pas.
 */

/** Multiple de minutes auquel une durée de cours est contrainte (`assertDurationOnGrid`). */
const GRILLE_MINUTES = 30;

/**
 * Durée exacte du tiers temps, en minutes : la durée normale, plus un tiers.
 *
 * `durationMinutes` est toujours un multiple de 30 (contrainte de l'API), donc lui-même multiple
 * de 3 : le résultat est toujours un nombre entier de minutes, jamais à arrondir pour l'affichage.
 * Exemple : 1 h 30 (90 min) -> 2 h (120 min). 1 h (60 min) -> 1 h 20 (80 min).
 */
export function dureeTiersTemps(durationMinutes: number): number {
  return (durationMinutes * 4) / 3;
}

/**
 * Durée à réserver dans le créneau et la salle pour un cours : la durée normale pour un cours
 * ordinaire, la durée tiers temps arrondie au multiple de 30 min supérieur pour une évaluation
 * (jamais en dessous du tiers temps dû, pour rester sur la grille des créneaux).
 */
export function dureeReservee(durationMinutes: number, isEvaluation: boolean): number {
  if (!isEvaluation) {
    return durationMinutes;
  }
  const tiersTemps = dureeTiersTemps(durationMinutes);
  return Math.ceil(tiersTemps / GRILLE_MINUTES) * GRILLE_MINUTES;
}
