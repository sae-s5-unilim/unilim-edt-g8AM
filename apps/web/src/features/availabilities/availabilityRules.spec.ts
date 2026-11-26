import { describe, expect, it } from 'vitest';
import type { AvailabilityRuleInput } from '@/types/models/availabilities';
import { toEditorRule, toSavedRule } from './availabilityRules';

const rule: AvailabilityRuleInput = {
  id: 7,
  day_id_enum: '0',
  available_from: '08:00',
  available_to: '12:00',
  week_id: null,
  week_ids: [1, 2],
  is_recurring: true,
  kind: 'UNAVAILABLE',
  nature: 'STRICT',
  series_id: 'serie-1',
  reason: 'Cours magistral de la licence',
};

describe('toEditorRule', () => {
  it('reprend chaque champ de la règle, motif compris', () => {
    expect(toEditorRule(rule)).toEqual(rule);
  });

  it('complète les valeurs par défaut, et un motif absent vaut « sans motif »', () => {
    const { kind: _kind, nature: _nature, is_recurring: _rec, reason: _reason, ...bare } = rule;

    expect(toEditorRule(bare)).toMatchObject({
      is_recurring: true,
      kind: 'UNAVAILABLE',
      nature: 'STRICT',
      reason: null,
    });
  });
});

describe('toSavedRule', () => {
  it('garde le motif, qui serait sinon perdu à l’enregistrement d’une salle ou d’un enseignant', () => {
    expect(toSavedRule(rule).reason).toBe('Cours magistral de la licence');
  });

  it('n’envoie pas l’identifiant', () => {
    expect(toSavedRule(rule)).not.toHaveProperty('id');
  });

  it('garde tous les autres champs de la règle', () => {
    const { id: _id, ...withoutId } = rule;
    expect(toSavedRule(rule)).toEqual(withoutId);
  });
});
