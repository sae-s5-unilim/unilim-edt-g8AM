import { describe, expect, it } from 'vitest';
import { GENERATION_CONSTRAINTS } from '@unilim-edt/shared';
import { buildConstraintMap, heavyConstraintsWarning } from './generationConstraints';

const catalogue = [
  { id: 'USE_CONSTRAINT_A', preference: false },
  { id: 'USE_CONSTRAINT_B', preference: false },
  { id: 'USE_PREF_C', preference: true },
  { id: 'USE_PREF_D', preference: true },
] as const;

describe('buildConstraintMap', () => {
  it('active toujours les contraintes obligatoires, même absentes de la sélection', () => {
    const map = buildConstraintMap([], catalogue);
    expect(map.USE_CONSTRAINT_A).toBe(true);
    expect(map.USE_CONSTRAINT_B).toBe(true);
  });

  it('n’active une préférence que si elle est cochée', () => {
    const map = buildConstraintMap(['USE_PREF_C'], catalogue);
    expect(map.USE_PREF_C).toBe(true);
    expect(map.USE_PREF_D).toBe(false);
  });

  it('couvre tout le catalogue partagé', () => {
    const map = buildConstraintMap([]);
    expect(Object.keys(map)).toHaveLength(GENERATION_CONSTRAINTS.length);
    for (const constraint of GENERATION_CONSTRAINTS) {
      if (!constraint.preference) expect(map[constraint.id]).toBe(true);
    }
  });
});

describe('heavyConstraintsWarning', () => {
  it('prévient quand les deux préférences « même salle » sont cochées', () => {
    const warning = heavyConstraintsWarning([
      'USE_PREF_TEACHER_SAME_ROOM',
      'USE_PREF_GROUP_SAME_ROOM',
    ]);
    expect(warning).toContain('Même salle pour un enseignant');
    expect(warning).toContain('Même salle pour un groupe');
    expect(warning).toContain('voire ne pas aboutir');
  });

  it('ne dit rien quand une seule des deux est cochée', () => {
    expect(heavyConstraintsWarning(['USE_PREF_TEACHER_SAME_ROOM'])).toBeNull();
    expect(heavyConstraintsWarning(['USE_PREF_GROUP_SAME_ROOM'])).toBeNull();
  });

  it('ne dit rien sans ces préférences', () => {
    expect(heavyConstraintsWarning([])).toBeNull();
    expect(heavyConstraintsWarning(new Set(['USE_PREF_17_19H']))).toBeNull();
  });
});
