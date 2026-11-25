import {
  dureeAvecTiersTemps,
  dureeReservee,
  dureeSansTiersTemps,
  type CoursTiersTemps,
} from '@unilim-edt/shared';
import type { EdtEvent } from '@/types/models/edt';

type EventTiersTemps = Pick<
  EdtEvent,
  'duration' | 'is_evaluation' | 'is_extra_time_included' | 'extra_time_minutes'
>;

/** Le tiers temps d'un cours de l'EDT, sous la forme qu'attendent les calculs partagés. */
export function coursTiersTemps(event: EventTiersTemps): CoursTiersTemps {
  return {
    isEvaluation: Boolean(event.is_evaluation),
    isExtraTimeIncluded: event.is_extra_time_included ?? false,
    extraTimeMinutes: event.extra_time_minutes ?? null,
  };
}

/** Durée que le cours occupe dans la grille, tiers temps ajouté compris. */
export function reservedMinutes(event: EventTiersTemps): number {
  return dureeReservee(event.duration, coursTiersTemps(event));
}

/**
 * Repères d'une évaluation dans son bloc, en minutes depuis le début du cours : la fin pour les
 * étudiants sans tiers temps (le trait en pointillés) et la fin du tiers temps (l'heure écrite).
 * `null` pour un cours qui n'est pas une évaluation.
 */
export function tiersTempsMarks(
  event: EventTiersTemps,
): { withoutMinutes: number; withMinutes: number } | null {
  const cours = coursTiersTemps(event);
  if (!cours.isEvaluation) {
    return null;
  }
  return {
    withoutMinutes: dureeSansTiersTemps(event.duration, cours),
    withMinutes: dureeAvecTiersTemps(event.duration, cours),
  };
}
