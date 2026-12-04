import { describe, expect, it } from 'vitest';
import {
  closingMinutesOf,
  findViolations,
  formatDuration,
  hasAudienceConflict,
  keepsLunchBreak,
  placementGrid,
  type EntryAudience,
  type PlacementContext,
} from './placement-rules';

const promotion: EntryAudience = {
  promotionId: 1,
  groupId: null,
  subgroupId: null,
  level: 'promotion',
};
const groupA: EntryAudience = { promotionId: 1, groupId: 2, subgroupId: null, level: 'group' };
const groupB: EntryAudience = { promotionId: 1, groupId: 3, subgroupId: null, level: 'group' };
const subgroupA1: EntryAudience = { promotionId: 1, groupId: 2, subgroupId: 6, level: 'subgroup' };
const subgroupA2: EntryAudience = { promotionId: 1, groupId: 2, subgroupId: 7, level: 'subgroup' };

/** Un TD d'une heure du groupe A, semaine vide, pause d'1 h entre 12:00 et 14:00. */
const context = (overrides: Partial<PlacementContext> = {}): PlacementContext => ({
  audience: groupA,
  teachers: [],
  rooms: [],
  duration: 60,
  lunch: { start: 12 * 60, end: 14 * 60 },
  lunchMinutes: 60,
  isEvaluation: false,
  isExtraTimeIncluded: false,
  extraTimeMinutes: null,
  weekEntries: [],
  teacherAvailabilities: [],
  roomAvailabilities: [],
  ...overrides,
});

describe('hasAudienceConflict', () => {
  it('oppose la promotion à tous ses publics, et un groupe à ses sous-groupes', () => {
    expect(hasAudienceConflict(promotion, subgroupA1)).toBe(true);
    expect(hasAudienceConflict(groupA, subgroupA1)).toBe(true);
    expect(hasAudienceConflict(subgroupA1, subgroupA1)).toBe(true);
  });

  it('laisse libres deux groupes, deux sous-groupes ou deux promotions différents', () => {
    expect(hasAudienceConflict(groupA, groupB)).toBe(false);
    expect(hasAudienceConflict(subgroupA1, subgroupA2)).toBe(false);
    expect(hasAudienceConflict(promotion, { ...promotion, promotionId: 9 })).toBe(false);
  });
});

describe('keepsLunchBreak', () => {
  const window = { start: 12 * 60, end: 14 * 60 };

  it('vrai si une heure reste libre d’affilée dans la fenêtre', () => {
    expect(keepsLunchBreak([{ start: 11 * 60, end: 13 * 60 }], window, 60)).toBe(true);
    expect(
      keepsLunchBreak(
        [
          { start: 12 * 60, end: 12 * 60 + 30 },
          { start: 13 * 60 + 30, end: 15 * 60 },
        ],
        window,
        60,
      ),
    ).toBe(true);
  });

  it('faux si les cours morcellent la fenêtre', () => {
    expect(
      keepsLunchBreak(
        [
          { start: 12 * 60 + 30, end: 13 * 60 },
          { start: 13 * 60 + 30, end: 14 * 60 },
        ],
        window,
        60,
      ),
    ).toBe(false);
  });
});

describe('formatDuration', () => {
  it.each([
    [30, '30 min'],
    [60, '1 h'],
    [90, '1 h 30'],
  ])('%i minutes → « %s »', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

describe('closingMinutesOf', () => {
  it('ferme à 19:30 en semaine et à 13:00 le samedi', () => {
    expect(closingMinutesOf('MONDAY')).toBe(19 * 60 + 30);
    expect(closingMinutesOf('SATURDAY')).toBe(13 * 60);
  });
});

describe('findViolations', () => {
  it('rend les règles enfreintes dans leur ordre, avec les jours fériés en premier', () => {
    const violations = findViolations(
      context({
        weekStartDate: new Date('2024-11-11T00:00:00.000Z'),
        holidays: [
          {
            name: 'Armistice 1918',
            startDate: new Date('2024-11-11T00:00:00.000Z'),
            endDate: new Date('2024-11-11T00:00:00.000Z'),
            isActive: true,
          },
        ],
      }),
      'MONDAY',
      19 * 60,
    );
    expect(violations.map((violation) => violation.message)).toEqual([
      'Le 2024-11-11 est un jour férié ou chômé (Armistice 1918). Aucun cours ne peut être placé ce jour-là.',
      'Le cours finirait après la fermeture de l’établissement (19:30).',
    ]);
  });

  it('compte le tiers temps ajouté d’une évaluation, pas celui compris dans sa durée', () => {
    // Évaluation de 2 h à 17:00 : finit à 19:00 avec le tiers temps compris, à 20:00 (2 h 40
    // arrondies à 3 h) avec le tiers temps ajouté, après la fermeture de 19:30.
    const evaluation = { duration: 120, isEvaluation: true, extraTimeMinutes: null };
    const closing = 'Le cours finirait après la fermeture de l’établissement (19:30).';
    const messages = (isExtraTimeIncluded: boolean) =>
      findViolations(context({ ...evaluation, isExtraTimeIncluded }), 'MONDAY', 17 * 60).map(
        (violation) => violation.message,
      );
    expect(messages(true)).not.toContain(closing);
    expect(messages(false)).toContain(closing);
  });

  it('ignore un jour férié inactif', () => {
    const violations = findViolations(
      context({
        weekStartDate: new Date('2024-11-11T00:00:00.000Z'),
        holidays: [
          {
            name: 'Armistice 1918',
            startDate: new Date('2024-11-11T00:00:00.000Z'),
            endDate: new Date('2024-11-11T00:00:00.000Z'),
            isActive: false,
          },
        ],
      }),
      'MONDAY',
      9 * 60,
    );
    expect(violations).toEqual([]);
  });

  it('ne demande pas de pause déjeuner le samedi', () => {
    const context4h = context({ duration: 240 });
    expect(findViolations(context4h, 'SATURDAY', 9 * 60)).toEqual([]);
    expect(findViolations(context4h, 'FRIDAY', 11 * 60).map((v) => v.message)).toEqual([
      'Les étudiants n’auraient plus 1 h de pause déjeuner entre 12:00 et 14:00.',
    ]);
  });

  it('rend forçable la seule indisponibilité d’un enseignant', () => {
    const violations = findViolations(
      context({
        teachers: [{ id: 7, name: 'Julie Durand' }],
        teacherAvailabilities: [
          {
            teacherId: 7,
            weekday: 'TUESDAY',
            kind: 'UNAVAILABLE',
            nature: 'STRICT',
            startTime: new Date('1970-01-01T08:00:00.000Z'),
            endTime: new Date('1970-01-01T10:00:00.000Z'),
          },
        ],
      }),
      'TUESDAY',
      8 * 60,
    );
    expect(violations).toEqual([
      { message: 'Julie Durand est indisponible à ce moment.', forceable: true },
    ]);
  });
});

describe('placementGrid', () => {
  it('propose chaque demi-heure de l’ouverture au dernier début possible', () => {
    const grid = placementGrid(context());
    expect(Object.keys(grid.availability)).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(Object.keys(grid.availability[0]!)).toHaveLength(23);
    expect(Object.keys(grid.availability[5]!)).toHaveLength(10);
    expect(grid.availability[0]!['18:30']).toBe(true);
    expect(grid.availability[0]!['19:00']).toBe(false);
    expect(grid.reasons[0]!['19:00']).toEqual([
      'Le cours finirait après la fermeture de l’établissement (19:30).',
    ]);
    expect(grid.forceable[0]).toEqual({});
  });
});
