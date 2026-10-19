import type { EdtYearGroups } from '@/types/models/edt';

export const PROMO_PREFIX = 'PROMO::';
export const GROUP_PREFIX = 'GROUP::';
export const SUBGROUP_PREFIX = 'SUBGROUP::';

export function isPromoSelection(value: string | null): value is string {
  return typeof value === 'string' && value.startsWith(PROMO_PREFIX);
}

export function isGroupSelection(value: string | null): value is string {
  return typeof value === 'string' && value.startsWith(GROUP_PREFIX);
}

export function isSubgroupSelection(value: string | null): value is string {
  return typeof value === 'string' && value.startsWith(SUBGROUP_PREFIX);
}

export function extractYearLabel(value: string): string {
  return value.slice(PROMO_PREFIX.length);
}

export function extractId(value: string): string | null {
  const groupMatch = value.match(new RegExp(`^${GROUP_PREFIX}(.+)$`));
  if (groupMatch) return groupMatch[1];

  const subgroupMatch = value.match(new RegExp(`^${SUBGROUP_PREFIX}(.+)$`));
  if (subgroupMatch) return subgroupMatch[1];

  return null;
}

export function buildPromoValue(yearLabel: string): string {
  return `${PROMO_PREFIX}${yearLabel}`;
}

export function buildGroupValue(groupId: number): string {
  return `${GROUP_PREFIX}${groupId}`;
}

export function buildSubgroupValue(subgroupId: number): string {
  return `${SUBGROUP_PREFIX}${subgroupId}`;
}

/**
 * Détermine le libellé affiché sur le badge du sélecteur de groupe :
 * - pour une promotion : « Promo BUT1 » (sans répéter « Promo » si le nom de la promo commence déjà par « Promo »)
 * - pour un groupe : « BUT1 · G1 »
 * - pour un sous-groupe : « BUT1 · G1A »
 * - sans sélection ou introuvable : « Sélectionner un groupe »
 */
export function formatSelectedGroupDisplay(
  modelValue: string | null,
  years: EdtYearGroups[],
): string {
  if (!modelValue) return 'Sélectionner un groupe';

  // 1. Sélection d'une promotion avec préfixe PROMO::
  if (isPromoSelection(modelValue)) {
    const raw = extractYearLabel(modelValue);
    const matchingYear = years.find((y) => y.label === raw || y.id.toString() === raw);
    const label = matchingYear?.label ?? raw;
    return label.toLowerCase().startsWith('promo') ? label : `Promo ${label}`;
  }

  // 2. Sélection directe d'une promotion par nom ou identifiant
  const directYear = years.find((y) => y.label === modelValue || y.id.toString() === modelValue);
  if (directYear) {
    return directYear.label.toLowerCase().startsWith('promo')
      ? directYear.label
      : `Promo ${directYear.label}`;
  }

  // 3. Sélection d'un groupe avec préfixe GROUP::
  if (isGroupSelection(modelValue)) {
    const id = extractId(modelValue);
    for (const year of years) {
      const found = year.groups.find((g) => g.type === 'group' && g.id.toString() === id);
      if (found) return `${year.label} · ${found.name}`;
    }
  }

  // 4. Sélection d'un sous-groupe avec préfixe SUBGROUP::
  if (isSubgroupSelection(modelValue)) {
    const id = extractId(modelValue);
    for (const year of years) {
      const found = year.groups.find((g) => g.type === 'subgroup' && g.id.toString() === id);
      if (found) return `${year.label} · ${found.name}`;
    }
  }

  // 5. Repli legacy : recherche par nom de groupe ou sous-groupe
  for (const year of years) {
    const found = year.groups.find((g) => g.name === modelValue);
    if (found) return `${year.label} · ${found.name}`;
  }

  return 'Sélectionner un groupe';
}

/**
 * Retrouve la promotion (année) correspondant à la sélection active.
 */
export function findMatchingYear(
  selection: string | null,
  years: EdtYearGroups[],
): EdtYearGroups | null {
  if (!selection) return null;

  return (
    years.find((year) => {
      if (isPromoSelection(selection)) {
        const raw = extractYearLabel(selection);
        return year.label === raw || year.id.toString() === raw;
      }

      if (isGroupSelection(selection)) {
        const id = extractId(selection);
        return year.groups.some((g) => g.type === 'group' && g.id.toString() === id);
      }

      if (isSubgroupSelection(selection)) {
        const id = extractId(selection);
        return year.groups.some((g) => g.type === 'subgroup' && g.id.toString() === id);
      }

      if (year.label === selection || year.id.toString() === selection) {
        return true;
      }

      if (year.groups.some((g) => g.name === selection)) {
        return true;
      }

      return false;
    }) ?? null
  );
}

