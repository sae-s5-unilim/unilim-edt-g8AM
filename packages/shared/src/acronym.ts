/**
 * Acronyme (trigramme) d'un utilisateur, affiché dans les emplois du temps : 2 à 3 lettres,
 * unique. Proposé à partir du prénom et du nom, et modifiable à la main.
 */

/** Lettres seules, en majuscules : sans accents, tirets, espaces ni apostrophes. */
export const lettersOnly = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase();

/**
 * Premier acronyme libre : l'initiale du prénom + l'initiale du nom (« Louis Biard » -> LB), puis,
 * s'il est pris, les lettres suivantes du nom (LBI, LBA…), puis celles du prénom, puis l'initiale
 * du prénom avec une autre lettre du nom. Trois lettres au plus, comme la colonne en base.
 *
 * `taken` : les acronymes déjà utilisés, sans tenir compte de la casse. Renvoie `null` si le
 * prénom ou le nom n'a pas de lettre, ou si aucune combinaison n'est libre.
 */
export function suggestAcronym(
  firstName: string,
  lastName: string,
  taken: Iterable<string>,
): string | null {
  const first = lettersOnly(firstName);
  const last = lettersOnly(lastName);
  if (first.length === 0 || last.length === 0) return null;

  const candidates: string[] = [`${first[0]}${last[0]}`];
  for (let i = 1; i < last.length; i++) candidates.push(`${first[0]}${last[0]}${last[i]}`);
  for (let i = 1; i < first.length; i++) candidates.push(`${first[0]}${first[i]}${last[0]}`);
  for (let i = 1; i < last.length; i++) candidates.push(`${first[0]}${last[i]}`);

  const used = new Set([...taken].map((acronym) => acronym.toUpperCase()));
  return candidates.find((candidate) => !used.has(candidate)) ?? null;
}
