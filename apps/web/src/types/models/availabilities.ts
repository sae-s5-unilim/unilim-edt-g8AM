import type { AvailabilityKind, AvailabilityNature } from '@unilim-edt/shared';

/** Jour d'une règle de disponibilité : de « 0 » (lundi) à « 5 » (samedi). */
export type AvailabilityDay = '0' | '1' | '2' | '3' | '4' | '5';

/** Règle de disponibilité saisie à l'écran, pour une salle comme pour un enseignant. */
export type AvailabilityRuleInput = {
  id?: number;
  week_id: number | null;
  week_ids?: number[];
  day_id_enum: AvailabilityDay;
  available_from: string;
  available_to: string;
  is_recurring?: boolean;
  kind?: AvailabilityKind;
  nature?: AvailabilityNature;
  series_id?: string | null;
  /** Motif facultatif de l'indisponibilité. */
  reason?: string | null;
};

/** Libellés de l'éditeur de disponibilités, propres à l'écran (salle ou enseignant). */
export interface AvailabilityEditorTexts {
  title: string;
  description?: string;
  empty: string;
  newTitle: string;
  editTitle: string;
  /** Libellé devant « Récurrent / Exceptionnel ». */
  frequencyLabel: string;
  recurringHint: string;
  exceptionalHint: string;
}
