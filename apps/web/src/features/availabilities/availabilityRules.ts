import type { AvailabilityRuleInput } from '@/types/models/availabilities';

/**
 * Règle de disponibilité telle que l'éditeur la manipule, avec ses valeurs par défaut : une règle
 * récurrente quand elle n'a pas de semaine, « indisponible » et « stricte » sans autre précision.
 *
 * Les formulaires d'une salle et d'un enseignant passent par cette fonction pour charger leurs
 * règles : chaque champ y est repris **explicitement**, motif compris. Un champ oublié ici est
 * perdu en silence à l'enregistrement.
 */
export function toEditorRule(a: AvailabilityRuleInput): AvailabilityRuleInput {
  return {
    id: a.id,
    day_id_enum: a.day_id_enum,
    available_from: a.available_from,
    available_to: a.available_to,
    week_id: a.week_id,
    week_ids: a.week_ids,
    is_recurring: a.is_recurring ?? a.week_id === null,
    kind: a.kind ?? 'UNAVAILABLE',
    nature: a.nature ?? 'STRICT',
    series_id: a.series_id ?? null,
    reason: a.reason ?? null,
  };
}

/** Règle prête à être envoyée : comme `toEditorRule`, sans l'identifiant ni les valeurs par défaut. */
export function toSavedRule(a: AvailabilityRuleInput): AvailabilityRuleInput {
  return {
    day_id_enum: a.day_id_enum,
    available_from: a.available_from,
    available_to: a.available_to,
    week_id: a.week_id,
    week_ids: a.week_ids,
    is_recurring: a.is_recurring ?? a.week_id === null,
    kind: a.kind,
    nature: a.nature,
    series_id: a.series_id,
    reason: a.reason,
  };
}
