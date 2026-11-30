import { weeklyCapacityMinutes } from '@unilim-edt/shared';
import { describe, expect, it } from 'vitest';
import {
  findWeeklyOverload,
  formatHours,
  overloadMessage,
  selectSlotsWithinCapacity,
  type CapacityPromotion,
  type CapacitySlot,
} from './weekly-capacity';

/** 57 h 30 : capacité d'une semaine avec 1 h de pause déjeuner. */
const CAPACITY = 3450;

const promotion: CapacityPromotion = {
  id: 1,
  name: 'BUT1',
  groups: [
    {
      id: 10,
      name: 'G1',
      subgroups: [
        { id: 100, name: 'G1A' },
        { id: 101, name: 'G1B' },
      ],
    },
    { id: 11, name: 'G2', subgroups: [] },
  ],
};

const slot = (overrides: Partial<CapacitySlot>): CapacitySlot => ({
  durationMinutes: 60,
  isNeutralized: false,
  isEvaluation: false,
  isExtraTimeIncluded: false,
  extraTimeMinutes: null,
  promotionId: null,
  groupId: null,
  subgroupId: null,
  ...overrides,
});

describe('weeklyCapacityMinutes', () => {
  it('vaut 57 h 30 avec les horaires par défaut et 1 h de pause', () => {
    expect(weeklyCapacityMinutes(60)).toBe(CAPACITY);
  });

  it('retire la pause déjeuner de chacun des cinq jours de semaine', () => {
    expect(weeklyCapacityMinutes(90)).toBe(CAPACITY - 5 * 30);
  });
});

describe('findWeeklyOverload', () => {
  it('accepte une semaine pile au plafond', () => {
    const slots = [slot({ subgroupId: 100, durationMinutes: CAPACITY })];
    expect(findWeeklyOverload([promotion], slots, CAPACITY)).toBeNull();
  });

  it('additionne les cours du sous-groupe, de son groupe et de sa promotion', () => {
    const slots = [
      slot({ subgroupId: 100, durationMinutes: 1200 }),
      slot({ groupId: 10, durationMinutes: 1200 }),
      slot({ promotionId: 1, durationMinutes: 1080 }),
    ];
    expect(findWeeklyOverload([promotion], slots, CAPACITY)).toEqual({
      label: 'le sous-groupe G1A du groupe G1 (BUT1)',
      plannedMinutes: 3480,
      capacityMinutes: CAPACITY,
    });
  });

  it('ne compte pas les cours d’un autre sous-groupe', () => {
    const slots = [
      slot({ subgroupId: 100, durationMinutes: 3000 }),
      slot({ subgroupId: 101, durationMinutes: 3000 }),
    ];
    expect(findWeeklyOverload([promotion], slots, CAPACITY)).toBeNull();
  });

  it('ignore un créneau neutralisé', () => {
    const slots = [
      slot({ subgroupId: 100, durationMinutes: CAPACITY }),
      slot({ subgroupId: 100, durationMinutes: 120, isNeutralized: true }),
    ];
    expect(findWeeklyOverload([promotion], slots, CAPACITY)).toBeNull();
  });

  it('compte une évaluation avec sa durée réservée (tiers temps)', () => {
    // 1 h 30 d'évaluation réserve 2 h : 55 h 30 + 2 h = 57 h 30, pile au plafond
    const atCap = [
      slot({ subgroupId: 100, durationMinutes: 3330 }),
      slot({ subgroupId: 100, durationMinutes: 90, isEvaluation: true }),
    ];
    expect(findWeeklyOverload([promotion], atCap, CAPACITY)).toBeNull();
    // 2 h d'évaluation réservent 3 h (2 h 40 arrondies) : 58 h 30
    const over = [
      slot({ subgroupId: 100, durationMinutes: 3330 }),
      slot({ subgroupId: 100, durationMinutes: 120, isEvaluation: true }),
    ];
    expect(findWeeklyOverload([promotion], over, CAPACITY)?.plannedMinutes).toBe(3510);
  });

  it('compte une évaluation au tiers temps compris pour sa seule durée', () => {
    // Les mêmes 2 h, tiers temps compris : 55 h 30 + 2 h = 57 h 30, pile au plafond
    const included = [
      slot({ subgroupId: 100, durationMinutes: 3330 }),
      slot({
        subgroupId: 100,
        durationMinutes: 120,
        isEvaluation: true,
        isExtraTimeIncluded: true,
      }),
    ];
    expect(findWeeklyOverload([promotion], included, CAPACITY)).toBeNull();
  });

  it('contrôle lui-même un groupe sans sous-groupe actif', () => {
    const slots = [slot({ groupId: 11, durationMinutes: 3480 })];
    expect(findWeeklyOverload([promotion], slots, CAPACITY)?.label).toBe('le groupe G2 (BUT1)');
  });

  it('contrôle elle-même une promotion sans groupe actif', () => {
    const alone: CapacityPromotion = { id: 2, name: 'BUT2', groups: [] };
    const slots = [slot({ promotionId: 2, durationMinutes: 3480 })];
    expect(findWeeklyOverload([alone], slots, CAPACITY)?.label).toBe('la promotion BUT2');
  });

  it('ne compte un public archivé (absent de l’arbre) pour personne', () => {
    const slots = [slot({ subgroupId: 999, durationMinutes: 6000 })];
    expect(findWeeklyOverload([promotion], slots, CAPACITY)).toBeNull();
  });

  it('ne contrôle que les publics qui suivent le créneau visé', () => {
    const slots = [
      slot({ subgroupId: 101, durationMinutes: 3600 }),
      slot({ subgroupId: 100, durationMinutes: 60 }),
    ];
    const concerned = { promotionId: null, groupId: null, subgroupId: 100 };
    expect(findWeeklyOverload([promotion], slots, CAPACITY, concerned)).toBeNull();
    // Un CM de la promotion concerne tous ses sous-groupes, G1B compris
    const promotionWide = { promotionId: 1, groupId: null, subgroupId: null };
    expect(findWeeklyOverload([promotion], slots, CAPACITY, promotionWide)?.label).toBe(
      'le sous-groupe G1B du groupe G1 (BUT1)',
    );
  });
});

describe('messages', () => {
  it('écrit les durées en heures lisibles', () => {
    expect(formatHours(3450)).toBe('57 h 30');
    expect(formatHours(3480)).toBe('58 h');
    expect(formatHours(30)).toBe('30 min');
  });

  it('nomme le public, les heures prévues et le maximum', () => {
    expect(
      overloadMessage({
        label: 'le sous-groupe G1A du groupe G1 (BUT1)',
        plannedMinutes: 3510,
        capacityMinutes: CAPACITY,
      }),
    ).toBe(
      'Le sous-groupe G1A du groupe G1 (BUT1) aurait 58 h 30 de cours prévus cette semaine, ' +
        'au-delà du maximum de 57 h 30.',
    );
  });
});

describe('selectSlotsWithinCapacity', () => {
  const tp = (subgroupId: number, durationMinutes: number) => ({
    durationMinutes,
    promotionId: null,
    groupId: null,
    subgroupId,
  });

  it('prend les créneaux dans l’ordre du fichier jusqu’au plafond', () => {
    const first = tp(100, 3000);
    const second = tp(100, 600);
    const { accepted, skipped } = selectSlotsWithinCapacity(
      [promotion],
      [],
      [first, second],
      CAPACITY,
    );
    expect(accepted).toEqual([first]);
    expect(skipped.map((item) => item.slot)).toEqual([second]);
    expect(skipped[0]?.overload.plannedMinutes).toBe(3600);
  });

  it('accepte un créneau pile au plafond', () => {
    const { accepted, skipped } = selectSlotsWithinCapacity(
      [promotion],
      [],
      [tp(100, CAPACITY)],
      CAPACITY,
    );
    expect(accepted).toHaveLength(1);
    expect(skipped).toEqual([]);
  });

  it('essaie quand même les créneaux suivants : un plus court peut tenir', () => {
    const long = tp(100, 600);
    const short = tp(100, 300);
    const { accepted, skipped } = selectSlotsWithinCapacity(
      [promotion],
      [slot({ subgroupId: 100, durationMinutes: 3000 })],
      [long, short],
      CAPACITY,
    );
    expect(accepted).toEqual([short]);
    expect(skipped.map((item) => item.slot)).toEqual([long]);
  });

  it('ne tient pas compte d’un autre public déjà trop chargé', () => {
    const { accepted } = selectSlotsWithinCapacity(
      [promotion],
      [slot({ subgroupId: 101, durationMinutes: CAPACITY + 60 })],
      [tp(100, 60)],
      CAPACITY,
    );
    expect(accepted).toHaveLength(1);
  });

  it('écarte un CM de promotion si un seul de ses sous-groupes dépasserait', () => {
    const cm = { durationMinutes: 600, promotionId: 1, groupId: null, subgroupId: null };
    const { accepted, skipped } = selectSlotsWithinCapacity(
      [promotion],
      [slot({ subgroupId: 101, durationMinutes: 3000 })],
      [cm],
      CAPACITY,
    );
    expect(accepted).toEqual([]);
    expect(skipped[0]?.overload.label).toBe('le sous-groupe G1B du groupe G1 (BUT1)');
  });
});
