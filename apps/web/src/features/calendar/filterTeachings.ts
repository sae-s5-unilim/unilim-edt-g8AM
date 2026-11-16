import type { Teaching } from '@/types/models/teachings';

/** Minuscules et sans accents : « Développement » se trouve en tapant « developpement ». */
const normalize = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Enseignements dont le titre ou le code contient tous les mots saisis, dans n'importe quel
 * ordre (« dev r1.01 » trouve « R1.01 Initiation au développement »). Sans saisie, tout reste.
 *
 * Le code Apogée n'est plus affiché mais reste cherchable, pour qui le connaît encore.
 */
export function filterTeachings<T extends Pick<Teaching, 'name' | 'apogee_code'>>(
  teachings: T[],
  query: string,
): T[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return teachings;

  return teachings.filter((teaching) => {
    const haystack = normalize(`${teaching.name} ${teaching.apogee_code ?? ''}`);
    return terms.every((term) => haystack.includes(term));
  });
}
