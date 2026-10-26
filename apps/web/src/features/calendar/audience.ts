/**
 * Public d'un cours de l'emploi du temps : la promotion entière, un groupe ou un sous-groupe
 * de cette promotion. Les listes déroulantes le manipulent comme une valeur texte.
 */
import type { Promotion } from '@unilim-edt/shared';

export const PROMOTION_AUDIENCE = 'promotion';

export interface AudienceOption {
  /** `promotion`, `group:<id>` ou `subgroup:<id>`. */
  value: string;
  label: string;
  /** Nom du groupe qui regroupe l'option dans la liste, vide pour la promotion entière. */
  group: string | null;
}

/** La valeur texte d'un public, à partir des identifiants d'un cours. */
export function audienceValue(
  groupId: number | null | undefined,
  subgroupId: number | null | undefined,
): string {
  if (subgroupId != null) return `subgroup:${subgroupId}`;
  if (groupId != null) return `group:${groupId}`;
  return PROMOTION_AUDIENCE;
}

/** Les identifiants à envoyer à l'API pour une valeur texte (les deux `null` : promotion entière). */
export function parseAudience(value: string): {
  groupId: number | null;
  subgroupId: number | null;
} {
  const match = /^(group|subgroup):(\d+)$/.exec(value);
  if (!match) return { groupId: null, subgroupId: null };
  const id = Number(match[2]);
  return match[1] === 'group'
    ? { groupId: id, subgroupId: null }
    : { groupId: null, subgroupId: id };
}

/** Les publics proposés pour une promotion : elle-même, puis chaque groupe et ses sous-groupes. */
export function buildAudienceOptions(
  promotion: Pick<Promotion, 'name'> & {
    groups: ReadonlyArray<{
      id: number;
      name: string;
      subgroups: ReadonlyArray<{ id: number; name: string }>;
    }>;
  },
): AudienceOption[] {
  const options: AudienceOption[] = [
    { value: PROMOTION_AUDIENCE, label: `Promotion entière (${promotion.name})`, group: null },
  ];
  for (const group of promotion.groups) {
    options.push({
      value: `group:${group.id}`,
      label: `Tout le groupe ${group.name}`,
      group: group.name,
    });
    for (const subgroup of group.subgroups) {
      options.push({ value: `subgroup:${subgroup.id}`, label: subgroup.name, group: group.name });
    }
  }
  return options;
}

/**
 * Les publics permis par le type d'un cours : un CM vise la promotion, un TD un groupe, un TP un
 * sous-groupe, une SAE n'importe lequel (même règle que l'API).
 */
export function audienceOptionsForType(
  options: AudienceOption[],
  courseType: string,
): AudienceOption[] {
  switch (courseType) {
    case 'CM':
      return options.filter((option) => option.value === PROMOTION_AUDIENCE);
    case 'TD':
      return options.filter((option) => option.value.startsWith('group:'));
    case 'TP':
      return options.filter((option) => option.value.startsWith('subgroup:'));
    default:
      return options;
  }
}
