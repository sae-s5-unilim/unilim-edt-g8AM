import type { Teaching } from '@/types/models/teachings';

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });

/**
 * Compare deux intitulés d'enseignement, les nombres comme des nombres : R1.2 avant R1.10, R1.10
 * avant R2.01. Sert à toutes les listes d'enseignements, pour qu'elles aient le même ordre.
 */
export const compareTeachingTitles = (a: string, b: string): number => collator.compare(a, b);

/** Enseignements dans l'ordre des intitulés. Le tableau reçu n'est pas modifié. */
export function sortTeachings<T extends Pick<Teaching, 'name'>>(teachings: T[]): T[] {
  return [...teachings].sort((a, b) => compareTeachingTitles(a.name, b.name));
}
