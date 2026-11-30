import { describe, expect, it } from 'vitest';
import { GENERATION_CONSTRAINTS } from '@unilim-edt/shared';
import {
  AVOID_GROUP_GAPS,
  AVOID_TEACHER_GAPS,
  CM_DAILY_LIMIT,
  buildConstraintMap,
  buildGenerationParameters,
  incompatibleConstraints,
  isValidCmMaxHours,
  isValidMaxToleratedGapMinutes,
  withoutIncompatible,
} from './generationConstraints';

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

describe('incompatibleConstraints', () => {
  it('grise « groupe » quand « enseignant » est cochée, en disant pourquoi', () => {
    const reasons = incompatibleConstraints(['USE_PREF_TEACHER_SAME_ROOM']);
    expect(Object.keys(reasons)).toEqual(['USE_PREF_GROUP_SAME_ROOM']);
    expect(reasons.USE_PREF_GROUP_SAME_ROOM).toContain('Même salle pour un enseignant');
    expect(reasons.USE_PREF_GROUP_SAME_ROOM).toContain('temps démesuré');
  });

  it('grise « enseignant » quand « groupe » est cochée', () => {
    const reasons = incompatibleConstraints(new Set(['USE_PREF_GROUP_SAME_ROOM']));
    expect(Object.keys(reasons)).toEqual(['USE_PREF_TEACHER_SAME_ROOM']);
    expect(reasons.USE_PREF_TEACHER_SAME_ROOM).toContain('Même salle pour un groupe');
  });

  it('ne grise rien sans préférence incompatible cochée', () => {
    expect(incompatibleConstraints([])).toEqual({});
    expect(incompatibleConstraints(['USE_PREF_17_19H'])).toEqual({});
  });
});

describe('withoutIncompatible', () => {
  it('garde la première des deux « même salle » et écarte l’autre', () => {
    expect(
      withoutIncompatible([
        'USE_PREF_17_19H',
        'USE_PREF_TEACHER_SAME_ROOM',
        'USE_PREF_GROUP_SAME_ROOM',
      ]),
    ).toEqual(['USE_PREF_17_19H', 'USE_PREF_TEACHER_SAME_ROOM']);
  });

  it('laisse intacte une liste sans incompatibilité', () => {
    expect(withoutIncompatible(['USE_PREF_17_19H', 'USE_PREF_GROUP_SAME_ROOM'])).toEqual([
      'USE_PREF_17_19H',
      'USE_PREF_GROUP_SAME_ROOM',
    ]);
  });
});

describe('catalogue partagé', () => {
  it('ne propose pas par défaut les deux « même salle » ensemble', () => {
    const defaults = GENERATION_CONSTRAINTS.filter((c) => c.preference && c.enabled).map(
      (c) => c.id,
    );
    expect(withoutIncompatible(defaults)).toEqual(defaults);
  });
});

describe('heures de CM par jour', () => {
  it('accepte des heures par tranches de 30 min entre 0,5 et 11,5', () => {
    for (const heures of [0.5, 3, 6, 11.5]) expect(isValidCmMaxHours(heures)).toBe(true);
    for (const heures of [0, 0.25, 12, -1, '6', null, Number.NaN]) {
      expect(isValidCmMaxHours(heures)).toBe(false);
    }
  });

  it('n’envoie le réglage que si la préférence est cochée', () => {
    expect(buildGenerationParameters([CM_DAILY_LIMIT], 4.5)).toEqual({ cmMaxHoursPerDay: 4.5 });
    expect(buildGenerationParameters(['USE_PREF_17_19H'], 4.5)).toEqual({});
    expect(buildGenerationParameters([CM_DAILY_LIMIT], 0.1)).toEqual({});
  });
});

describe('tolérance de trou', () => {
  it('accepte une durée en minutes par tranches de 30 min entre 0 et 360', () => {
    for (const minutes of [0, 30, 60, 90, 120, 360]) {
      expect(isValidMaxToleratedGapMinutes(minutes)).toBe(true);
    }
    for (const minutes of [-30, 15, 45, 390, '30', null, Number.NaN]) {
      expect(isValidMaxToleratedGapMinutes(minutes)).toBe(false);
    }
  });

  it('n’envoie la tolérance que si une préférence de trou est cochée', () => {
    expect(buildGenerationParameters([AVOID_GROUP_GAPS], 6, 60)).toEqual({
      maxToleratedGapMinutes: 60,
    });
    expect(buildGenerationParameters([AVOID_TEACHER_GAPS], 6, 30)).toEqual({
      maxToleratedGapMinutes: 30,
    });
    expect(buildGenerationParameters(['USE_PREF_17_19H'], 6, 60)).toEqual({});
  });
});
