import { describe, expect, it } from 'vitest';
import { SlotType, type CalendarContent } from '@/types/models/calendars';
import { buildSlotPayload, canCopyInto, copySlotPayload } from './slotPayload';

const group = { id: 12, promotionId: 3 };

describe('buildSlotPayload', () => {
  it('vise la promotion de la case pour un CM', () => {
    const payload = buildSlotPayload({
      type: SlotType.CM,
      groupData: group,
      weekId: 5,
      teachingId: 9,
      hours: 1.5,
      teacherIds: [7],
    });
    expect(payload).toMatchObject({
      courseType: 'CM',
      durationMinutes: 90,
      promotionId: 3,
      groupId: null,
      subgroupId: null,
      teacherIds: [7],
      isEvaluation: false,
      // Une nouvelle évaluation a son tiers temps compris dans la durée, calculé
      isExtraTimeIncluded: true,
      extraTimeMinutes: null,
    });
  });

  it('vise le groupe pour un TD et le sous-groupe pour un TP', () => {
    const base = { groupData: group, weekId: 5, teachingId: 9, hours: 2, teacherIds: [] };
    expect(buildSlotPayload({ ...base, type: SlotType.TD })).toMatchObject({
      promotionId: null,
      groupId: 12,
      subgroupId: null,
    });
    expect(buildSlotPayload({ ...base, type: SlotType.TP })).toMatchObject({
      promotionId: null,
      groupId: null,
      subgroupId: 12,
    });
  });
});

describe('copySlotPayload', () => {
  const source: CalendarContent = {
    id: 40,
    hours: 2,
    teachers: [{ id: 7, code: 'AB' }],
    teacherCodes: ['AB'],
    type: SlotType.TD,
    isNeutralized: true,
    isEvaluation: true,
    isExtraTimeIncluded: false,
    extraTimeMinutes: 20,
    isAutonomous: false,
    isReplaced: true,
    substituteId: 8,
  };

  it('reprend les heures, les enseignants et les indicateurs, mais le public de la case visée', () => {
    const payload = copySlotPayload(source, {
      type: SlotType.TD,
      groupData: { id: 99, promotionId: 3 },
      weekId: 6,
      teachingId: 9,
    });
    expect(payload).toMatchObject({
      weekId: 6,
      groupId: 99,
      durationMinutes: 120,
      teacherIds: [7],
      substituteTeacherId: 8,
      isNeutralized: true,
      isEvaluation: true,
      isExtraTimeIncluded: false,
      extraTimeMinutes: 20,
      isReplaced: true,
    });
  });

  it("préfère la liste d'identifiants fournie par l'API", () => {
    const payload = copySlotPayload(
      { ...source, teacherIds: [1, 2] },
      { type: SlotType.TD, groupData: group, weekId: 5, teachingId: 9 },
    );
    expect(payload.teacherIds).toEqual([1, 2]);
  });
});

describe('canCopyInto', () => {
  it('accepte une case du même type, y compris celle du cours', () => {
    expect(canCopyInto(SlotType.CM, SlotType.CM)).toBe(true);
  });

  it('refuse un autre type ou une case sans type', () => {
    expect(canCopyInto(SlotType.CM, SlotType.TD)).toBe(false);
    expect(canCopyInto(SlotType.CM, null)).toBe(false);
  });
});
