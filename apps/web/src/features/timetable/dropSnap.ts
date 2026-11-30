/**
 * Où poser un cours qu'on glisse : il est tenu par son milieu et se cale sur le début possible le
 * plus proche. Toutes les heures sont en minutes depuis minuit.
 */

import { END_MINUTES, SLOT_MINUTES, START_MINUTES } from './gridTime';

/** Distance maximale entre le pointeur et la place d'un cours possible pour qu'il s'y cale. */
export const SNAP_DISTANCE_MINUTES = 60;

/** Début visé quand le pointeur est au milieu du cours, calé sur la demi-heure et dans la grille. */
export function centeredStart(pointer: number, duration: number): number {
  const rounded = Math.round((pointer - duration / 2) / SLOT_MINUTES) * SLOT_MINUTES;
  return Math.max(START_MINUTES, Math.min(rounded, END_MINUTES - SLOT_MINUTES));
}

/**
 * Début retenu parmi `starts` (les débuts possibles du jour) : parmi ceux dont la place du cours
 * passe à moins de `maxDistance` minutes du pointeur (ou le contient), celui qui met le milieu du
 * cours au plus près du pointeur. `null` quand aucun ne convient : le dépôt sera refusé.
 */
export function snapStart(
  starts: readonly number[],
  duration: number,
  pointer: number,
  maxDistance = SNAP_DISTANCE_MINUTES,
): number | null {
  const wanted = pointer - duration / 2;
  let best: number | null = null;
  let bestGap = Number.POSITIVE_INFINITY;
  for (const start of starts) {
    const end = start + duration;
    const outside = Math.max(start - pointer, pointer - end, 0);
    const gap = Math.abs(start - wanted);
    if (outside <= maxDistance && gap < bestGap) {
      best = start;
      bestGap = gap;
    }
  }
  return best;
}
