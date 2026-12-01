import type { Teaching } from '@/types/models/teachings';

/**
 * Enseignement à afficher une fois chargés ceux d'une année : celui déjà choisi s'il en fait
 * partie, sinon le premier de la liste. Aucun quand l'année n'a pas d'enseignement : la grille
 * ne doit pas garder celui d'une autre année.
 */
export function teachingToShow<T extends Pick<Teaching, 'id'>>(
  teachings: T[],
  currentId: number | null | undefined,
): T | null {
  return teachings.find((teaching) => teaching.id === currentId) ?? teachings[0] ?? null;
}
