import { describe, expect, it } from 'vitest';
import {
  calculateSlotVolumes,
  cmHours,
  tdHours,
  tpHours,
  type SlotForVolume,
} from './teaching-volumes';

const slot = (overrides: Partial<SlotForVolume>): SlotForVolume => ({
  teachingId: 1,
  courseType: 'CM',
  durationMinutes: 60,
  promotionId: null,
  groupId: null,
  subgroupId: null,
  ...overrides,
});

describe('cmHours', () => {
  it('additionne les CM de la promotion', () => {
    expect(cmHours([slot({ promotionId: 1 }), slot({ promotionId: 1, durationMinutes: 90 })])).toBe(
      2.5,
    );
  });

  it('ajoute le groupe le mieux servi aux CM de la promotion', () => {
    expect(
      cmHours([
        slot({ promotionId: 1, durationMinutes: 120 }),
        slot({ groupId: 2, durationMinutes: 60 }),
        slot({ groupId: 3, durationMinutes: 90 }),
      ]),
    ).toBe(3.5);
  });

  it('compte le groupe le mieux servi quand aucun CM ne vise la promotion', () => {
    expect(cmHours([slot({ groupId: 2 }), slot({ groupId: 2 }), slot({ groupId: 3 })])).toBe(2);
  });
});

describe('tdHours', () => {
  it('ajoute le groupe le mieux servi aux TD de la promotion', () => {
    expect(
      tdHours([
        slot({ courseType: 'TD', promotionId: 1, durationMinutes: 30 }),
        slot({ courseType: 'TD', groupId: 2, durationMinutes: 120 }),
        slot({ courseType: 'TD', groupId: 3, durationMinutes: 60 }),
      ]),
    ).toBe(2.5);
  });
});

describe('tpHours', () => {
  it('ajoute le sous-groupe le mieux servi aux TP hors sous-groupe', () => {
    expect(
      tpHours([
        slot({ courseType: 'TP', groupId: 2, durationMinutes: 60 }),
        slot({ courseType: 'TP', subgroupId: 4, durationMinutes: 180 }),
        slot({ courseType: 'TP', subgroupId: 5, durationMinutes: 60 }),
      ]),
    ).toBe(4);
  });
});

describe('calculateSlotVolumes', () => {
  it('donne un volume par enseignement qui a des créneaux, 0 pour un type sans créneau', () => {
    const volumes = calculateSlotVolumes([
      slot({ teachingId: 1, promotionId: 1 }),
      slot({ teachingId: 1, courseType: 'TD', groupId: 2, durationMinutes: 90 }),
      slot({ teachingId: 2, courseType: 'TP', subgroupId: 4, durationMinutes: 120 }),
    ]);
    expect([...volumes.entries()]).toEqual([
      [1, { cm: 1, td: 1.5, tp: 0 }],
      [2, { cm: 0, td: 0, tp: 2 }],
    ]);
  });

  it('ne rend rien sans créneau', () => {
    expect(calculateSlotVolumes([]).size).toBe(0);
  });
});
