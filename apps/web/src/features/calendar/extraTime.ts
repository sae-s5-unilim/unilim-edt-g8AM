import {
  dureeAvecTiersTemps,
  dureeReservee,
  dureeSansTiersTemps,
  erreurTiersTemps,
  tiersTempsCalcule,
  type CoursTiersTemps,
} from '@unilim-edt/shared';

/** Une durée en minutes, en français : 40 -> « 40 min », 120 -> « 2 h », 67 -> « 1 h 07 ». */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

/**
 * Durée montrée dans le champ du tiers temps : sans tiers temps quand il est compris dans la durée
 * (c'est celle des autres étudiants qui se règle), avec tiers temps quand il s'y ajoute.
 */
export function shownDuration(durationMinutes: number, included: boolean, extra: number | null) {
  const cours: CoursTiersTemps = {
    isEvaluation: true,
    isExtraTimeIncluded: included,
    extraTimeMinutes: extra,
  };
  return included
    ? dureeSansTiersTemps(durationMinutes, cours)
    : dureeAvecTiersTemps(durationMinutes, cours);
}

/**
 * Tiers temps à enregistrer d'après la durée tapée dans le champ : la différence avec la durée du
 * cours, ou `null` quand elle redonne le calcul (rien à saisir à la main).
 */
export function extraFromShown(
  durationMinutes: number,
  included: boolean,
  shownMinutes: number,
): number | null {
  const extra = included ? durationMinutes - shownMinutes : shownMinutes - durationMinutes;
  return extra === tiersTempsCalcule(durationMinutes, included) ? null : extra;
}

/**
 * Phrase d'une évaluation sur la carte du prévisionnel et dans l'infobulle : « Évaluation, tiers
 * temps compris : 1 h 30 sans tiers temps, 2 h réservées ».
 */
export function extraTimeSummary(durationMinutes: number, cours: CoursTiersTemps): string {
  const reserved = formatMinutes(dureeReservee(durationMinutes, cours));
  if (cours.isExtraTimeIncluded) {
    const without = formatMinutes(dureeSansTiersTemps(durationMinutes, cours));
    return `Évaluation, tiers temps compris : ${without} sans tiers temps, ${reserved} réservées`;
  }
  const withExtra = formatMinutes(dureeAvecTiersTemps(durationMinutes, cours));
  return `Évaluation, tiers temps ajouté : ${withExtra} avec tiers temps, ${reserved} réservées`;
}

/** Durée en minutes d'après le champ « Heures » (« 1.5 », « 1,5 » ou 1.5) ; 0 si illisible. */
export function minutesFromHours(hours: string | number | null | undefined): number {
  const value = Number.parseFloat(String(hours ?? '').replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? Math.round(value * 60) : 0;
}

/**
 * Erreur du champ du tiers temps, dite avec la durée que l'on y tape (sans ou avec tiers temps)
 * plutôt qu'avec le temps en plus que l'API vérifie ; `null` si la saisie convient.
 */
export function extraTimeFieldError(
  durationMinutes: number,
  included: boolean,
  extra: number | null,
): string | null {
  const error = erreurTiersTemps(durationMinutes, {
    isEvaluation: true,
    isExtraTimeIncluded: included,
    extraTimeMinutes: extra,
  });
  if (error === null || extra === null) {
    return null;
  }
  const duration = formatMinutes(durationMinutes);
  if (included) {
    return extra < 1
      ? `La durée sans tiers temps doit être plus courte que ${duration}.`
      : 'La durée sans tiers temps doit être d’au moins une minute.';
  }
  return extra < 1
    ? `La durée avec tiers temps doit être plus longue que ${duration}.`
    : `La durée avec tiers temps ne peut pas dépasser ${formatMinutes(durationMinutes * 2)}.`;
}
