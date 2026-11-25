import { dureeTiersTemps } from '@unilim-edt/shared';

/** « 2 h », « 1 h 30 », « 30 min ». */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

/**
 * Durée d'un cours pour la zone d'attente. Une évaluation donne aussi sa durée avec le tiers
 * temps : « 2 h (2 h 40 avec tiers temps) ».
 */
export function durationLabel(minutes: number, isEvaluation = false): string {
  const normal = formatDuration(minutes);
  return isEvaluation
    ? `${normal} (${formatDuration(dureeTiersTemps(minutes))} avec tiers temps)`
    : normal;
}
