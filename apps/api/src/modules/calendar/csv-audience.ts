/**
 * Résolution du public d'une ligne du CSV du prévisionnel (colonnes `annee` et `groupe`).
 * Fonction pure, sans Prisma : l'import lui passe les promotions de l'année.
 */

export interface CsvSubgroup {
  id: number;
  name: string;
  archived: boolean;
}

export interface CsvGroup {
  id: number;
  name: string;
  archived: boolean;
  subgroups: CsvSubgroup[];
}

export interface CsvPromotion {
  id: number;
  name: string;
  groups: CsvGroup[];
}

export type CsvAudience =
  | { ok: true; promotionId: number; groupId?: number; subgroupId?: number; audience: string }
  | { ok: false; reason: string; audience: string };

const compareNames = (a: { name: string }, b: { name: string }): number =>
  a.name.localeCompare(b.name, 'fr', { numeric: true });

const sameName = (a: string, b: string): boolean =>
  a.trim().toUpperCase() === b.trim().toUpperCase();

/**
 * Trouve le public d'une ligne.
 *
 * - `annee` : rang (à partir de 1) de la promotion parmi celles de l'année triées par nom.
 * - `code` : `0` = promotion entière ; `AG` = groupe n°G ; `AGS` = groupe n°G, sous-groupe n°S
 *   (1 = A, 2 = B…). Un CM vise toujours la promotion ; un TP avec un code à 2 chiffres vise
 *   le premier sous-groupe du groupe.
 * - Le groupe n°G est celui nommé `G<G>` ou `<G>` dans la promotion, sinon le G-ième groupe non
 *   archivé. Le sous-groupe n°S suit la même règle avec `<groupe><lettre>` ou `<lettre>`.
 */
export const resolveCsvAudience = (
  promotions: CsvPromotion[],
  annee: number,
  code: string,
  courseType: 'CM' | 'TD' | 'TP',
): CsvAudience => {
  const cleanCode = code.trim();
  const sorted = [...promotions].sort(compareNames);
  const promotion = Number.isInteger(annee) && annee >= 1 ? sorted[annee - 1] : undefined;
  if (!promotion) {
    return {
      ok: false,
      audience: cleanCode,
      reason: `Promotion introuvable : pas de promotion n°${annee} dans l'année (code ${cleanCode}).`,
    };
  }

  if (courseType === 'CM' || /^0+$/.test(cleanCode)) {
    return { ok: true, promotionId: promotion.id, audience: promotion.name };
  }
  if (!/^\d{2,3}$/.test(cleanCode)) {
    return {
      ok: false,
      audience: cleanCode,
      reason: `Code de groupe invalide : « ${cleanCode} » (attendu 0, 2 ou 3 chiffres).`,
    };
  }

  const groupNumber = Number(cleanCode.charAt(1));
  const groups = promotion.groups.filter((g) => !g.archived).sort(compareNames);
  const group =
    groups.find((g) => sameName(g.name, `G${groupNumber}`) || sameName(g.name, `${groupNumber}`)) ??
    (groupNumber >= 1 ? groups[groupNumber - 1] : undefined);
  if (!group) {
    return {
      ok: false,
      audience: cleanCode,
      reason: `Groupe introuvable : pas de groupe n°${groupNumber} dans la promotion ${promotion.name} (code ${cleanCode}).`,
    };
  }

  const wantsSubgroup = cleanCode.length === 3 || courseType === 'TP';
  if (!wantsSubgroup) {
    return { ok: true, promotionId: promotion.id, groupId: group.id, audience: group.name };
  }

  const subgroupNumber = cleanCode.length === 3 ? Number(cleanCode.charAt(2)) : 1;
  const letter = String.fromCharCode(64 + subgroupNumber);
  const subgroups = group.subgroups.filter((s) => !s.archived).sort(compareNames);
  const subgroup =
    (subgroupNumber >= 1
      ? subgroups.find(
          (s) => sameName(s.name, `${group.name}${letter}`) || sameName(s.name, letter),
        )
      : undefined) ?? (subgroupNumber >= 1 ? subgroups[subgroupNumber - 1] : undefined);
  if (!subgroup) {
    return {
      ok: false,
      audience: cleanCode,
      reason: `Sous-groupe introuvable : pas de sous-groupe n°${subgroupNumber} dans le groupe ${group.name} de la promotion ${promotion.name} (code ${cleanCode}).`,
    };
  }
  return {
    ok: true,
    promotionId: promotion.id,
    groupId: group.id,
    subgroupId: subgroup.id,
    audience: subgroup.name,
  };
};
