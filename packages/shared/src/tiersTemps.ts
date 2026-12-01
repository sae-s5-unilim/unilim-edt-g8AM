/**
 * Tiers temps d'une évaluation : un tiers de temps en plus que la durée normale (demande de
 * Mme Poursat). Une évaluation dit si ce tiers temps est **compris** dans sa durée
 * (`isExtraTimeIncluded`, la durée saisie est alors celle des étudiants qui ont le tiers temps)
 * ou s'y **ajoute** (la durée saisie est celle des autres étudiants). Sa durée se calcule, ou se
 * saisit à la main (`extraTimeMinutes`, le temps en plus) ; seule la saisie s'enregistre.
 */

/** Multiple de minutes auquel une durée de cours est contrainte (`assertDurationOnGrid`). */
const GRILLE_MINUTES = 30;

/** Ce qu'il faut savoir d'un cours pour calculer son tiers temps. */
export interface CoursTiersTemps {
  isEvaluation: boolean;
  /** Vrai : le tiers temps est compris dans la durée. Faux : il s'y ajoute. */
  isExtraTimeIncluded: boolean;
  /** Tiers temps (le temps en plus) saisi à la main, en minutes ; `null` : calculé. */
  extraTimeMinutes: number | null;
}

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
 * Tiers temps calculé, c'est-à-dire le temps en plus, en minutes.
 *
 * Ajouté : un tiers de la durée (1 h 30 -> 30 min). Compris : la durée moins ses trois quarts,
 * arrondis à la minute inférieure pour que la durée normale reste un nombre entier de minutes
 * (1 h 30 -> 1 h 07 de durée normale, donc 23 min de tiers temps).
 */
export function tiersTempsCalcule(durationMinutes: number, isExtraTimeIncluded: boolean): number {
  if (isExtraTimeIncluded) {
    return durationMinutes - Math.floor((durationMinutes * 3) / 4);
  }
  return dureeTiersTemps(durationMinutes) - durationMinutes;
}

/** Tiers temps retenu : la saisie à la main si elle existe, sinon le calcul. */
export function minutesTiersTemps(durationMinutes: number, cours: CoursTiersTemps): number {
  return cours.extraTimeMinutes ?? tiersTempsCalcule(durationMinutes, cours.isExtraTimeIncluded);
}

/** Durée pour les étudiants sans tiers temps. */
export function dureeSansTiersTemps(durationMinutes: number, cours: CoursTiersTemps): number {
  if (!cours.isEvaluation || !cours.isExtraTimeIncluded) {
    return durationMinutes;
  }
  return durationMinutes - minutesTiersTemps(durationMinutes, cours);
}

/** Durée pour les étudiants qui ont le tiers temps. */
export function dureeAvecTiersTemps(durationMinutes: number, cours: CoursTiersTemps): number {
  if (!cours.isEvaluation || cours.isExtraTimeIncluded) {
    return durationMinutes;
  }
  return durationMinutes + minutesTiersTemps(durationMinutes, cours);
}

/**
 * Durée à réserver dans le créneau et la salle : la durée saisie pour un cours ordinaire ou une
 * évaluation dont le tiers temps est compris ; sinon la durée avec tiers temps, arrondie au
 * multiple de 30 min supérieur (jamais en dessous du tiers temps dû, pour rester sur la grille).
 */
export function dureeReservee(durationMinutes: number, cours: CoursTiersTemps): number {
  const avecTiersTemps = dureeAvecTiersTemps(durationMinutes, cours);
  if (avecTiersTemps === durationMinutes) {
    return durationMinutes;
  }
  return Math.ceil(avecTiersTemps / GRILLE_MINUTES) * GRILLE_MINUTES;
}

/** Un tiers temps saisi à la main dure au moins une minute. */
export const TIERS_TEMPS_VIDE = 'Le tiers temps doit durer au moins une minute.';
/** Un tiers temps compris doit laisser du temps aux étudiants qui n'en ont pas. */
export const TIERS_TEMPS_COMPRIS_TROP_LONG =
  'Le tiers temps compris dans la durée doit être plus court que l’évaluation.';
/** Un tiers temps ajouté ne peut pas dépasser la durée de l'évaluation. */
export const TIERS_TEMPS_AJOUTE_TROP_LONG =
  'Le tiers temps ajouté ne peut pas dépasser la durée de l’évaluation.';

/**
 * Vérifie un tiers temps saisi à la main face à la durée du cours ; renvoie le message d'erreur,
 * ou `null` s'il convient (ou s'il n'y a rien de saisi, ou si le cours n'est pas une évaluation).
 */
export function erreurTiersTemps(durationMinutes: number, cours: CoursTiersTemps): string | null {
  if (!cours.isEvaluation || cours.extraTimeMinutes === null) {
    return null;
  }
  if (cours.extraTimeMinutes < 1) {
    return TIERS_TEMPS_VIDE;
  }
  if (cours.isExtraTimeIncluded && cours.extraTimeMinutes >= durationMinutes) {
    return TIERS_TEMPS_COMPRIS_TROP_LONG;
  }
  if (!cours.isExtraTimeIncluded && cours.extraTimeMinutes > durationMinutes) {
    return TIERS_TEMPS_AJOUTE_TROP_LONG;
  }
  return null;
}
