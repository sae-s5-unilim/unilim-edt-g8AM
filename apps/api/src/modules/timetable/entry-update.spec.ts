import { BadRequestException, ConflictException } from '@nestjs/common';
import type { UpdateTimetableEntry } from '@unilim-edt/shared';
import { describe, expect, it } from 'vitest';
import {
  assertLockable,
  assertPostponementAllows,
  changesPlacement,
  changesPostponedCopyIdentity,
  entryUpdateData,
  targetPlacement,
  type ExistingEntry,
} from './entry-update';

const existing = (overrides: Partial<ExistingEntry> = {}): ExistingEntry => ({
  postponedToId: null,
  postponedFrom: null,
  weekday: 'MONDAY',
  startTime: new Date('1970-01-01T10:00:00.000Z'),
  groupId: 2,
  subgroupId: null,
  durationMinutes: 60,
  isNeutralized: false,
  isEvaluation: false,
  isExtraTimeIncluded: false,
  extraTimeMinutes: null,
  isAutonomous: false,
  isReplaced: false,
  teachers: [{ teacherId: 7 }],
  ...overrides,
});

/** Corps d'une modification, tel que le contrôleur le reçoit après validation. */
const input = (body: UpdateTimetableEntry): UpdateTimetableEntry => body;

describe('changesPostponedCopyIdentity', () => {
  it('accepte les valeurs actuelles renvoyées par l’écran de modification', () => {
    expect(
      changesPostponedCopyIdentity(
        existing(),
        input({ durationMinutes: 60, groupId: 2, teacherIds: [7, 7], weekday: 'TUESDAY' }),
      ),
    ).toBe(false);
  });

  it('repère un autre public, d’autres enseignants ou une autre durée', () => {
    expect(changesPostponedCopyIdentity(existing(), input({ groupId: 3 }))).toBe(true);
    expect(changesPostponedCopyIdentity(existing(), input({ teacherIds: [8] }))).toBe(true);
    expect(changesPostponedCopyIdentity(existing(), input({ durationMinutes: 90 }))).toBe(true);
  });
});

describe('assertPostponementAllows', () => {
  it('gèle une référence et refuse de changer l’identité d’une copie', () => {
    expect(() => assertPostponementAllows(existing({ postponedToId: 5 }), input({}))).toThrow(
      ConflictException,
    );
    expect(() =>
      assertPostponementAllows(
        existing({ postponedFrom: { id: 4 } }),
        input({ isEvaluation: true }),
      ),
    ).toThrow(ConflictException);
    expect(() =>
      assertPostponementAllows(
        existing({ postponedFrom: { id: 4 } }),
        input({ weekday: 'FRIDAY' }),
      ),
    ).not.toThrow();
  });

  it('refuse de changer le tiers temps d’une copie, mais accepte la valeur actuelle', () => {
    const copy = existing({ postponedFrom: { id: 4 }, isEvaluation: true });
    expect(() => assertPostponementAllows(copy, input({ isExtraTimeIncluded: true }))).toThrow(
      ConflictException,
    );
    expect(() => assertPostponementAllows(copy, input({ extraTimeMinutes: 20 }))).toThrow(
      ConflictException,
    );
    expect(() =>
      assertPostponementAllows(copy, input({ isExtraTimeIncluded: false, extraTimeMinutes: null })),
    ).not.toThrow();
  });
});

describe('targetPlacement et assertLockable', () => {
  it('prend le jour et l’heure envoyés, sinon ceux du cours', () => {
    expect(targetPlacement(existing(), input({}))).toEqual({
      weekday: 'MONDAY',
      startTime: '10:00',
    });
    expect(targetPlacement(existing(), input({ weekday: null, startTime: null }))).toEqual({
      weekday: null,
      startTime: null,
    });
  });

  it('refuse de verrouiller un cours en attente', () => {
    expect(() => assertLockable(input({ isLocked: true }), false)).toThrow(BadRequestException);
    expect(() => assertLockable(input({ isLocked: true }), true)).not.toThrow();
  });
});

describe('changesPlacement', () => {
  it('revérifie pour le placement, le public, les ressources et l’évaluation seulement', () => {
    expect(changesPlacement(input({ isNeutralized: true }))).toBe(false);
    expect(changesPlacement(input({ isEvaluation: false }))).toBe(true);
    expect(changesPlacement(input({ isExtraTimeIncluded: false }))).toBe(true);
    expect(changesPlacement(input({ extraTimeMinutes: 20 }))).toBe(true);
    expect(changesPlacement(input({ subgroupId: null }))).toBe(true);
    expect(changesPlacement(input({ roomIds: [] }))).toBe(true);
  });
});

describe('entryUpdateData', () => {
  it('n’écrit que les champs envoyés', () => {
    expect(entryUpdateData(input({ isNeutralized: true }), true, undefined)).toEqual({
      isNeutralized: true,
    });
  });

  it('retire le verrou d’un cours remis en attente, même demandé', () => {
    expect(
      entryUpdateData(input({ weekday: null, startTime: null, isLocked: true }), false, undefined),
    ).toEqual({ weekday: null, startTime: null, isLocked: false });
  });

  it('efface le motif de refus d’un cours posé, et remplace public, salles et enseignants', () => {
    expect(
      entryUpdateData(
        input({ weekday: 'FRIDAY', startTime: '09:00', roomIds: [3], teacherIds: [7] }),
        true,
        {
          groupId: null,
          subgroupId: 6,
          audience: { promotionId: 1, groupId: 2, subgroupId: 6, level: 'subgroup' },
        },
      ),
    ).toEqual({
      weekday: 'FRIDAY',
      startTime: new Date('1970-01-01T09:00:00.000Z'),
      unplacedReason: null,
      group: { disconnect: true },
      subgroup: { connect: { id: 6 } },
      rooms: { deleteMany: {}, create: [{ roomId: 3 }] },
      teachers: { deleteMany: {}, create: [{ teacherId: 7 }] },
    });
  });
});
