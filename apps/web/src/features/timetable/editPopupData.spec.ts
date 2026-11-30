import { describe, expect, it } from 'vitest';
import { SlotType } from '@/types/models/calendars';
import type { EdtEvent } from '@/types/models/edt';
import { toEditPopupData } from './editPopupData';

const event = {
  id: 7,
  week_id: 3,
  promotion_id: 1,
  day_id: 1,
  start_time: '10:00',
  duration: 90,
  teaching_id: 12,
  group_id: 4,
  type: 'TD',
  is_evaluation: true,
  is_extra_time_included: false,
  extra_time_minutes: 20,
  postponement: { role: 'COPY' },
  rooms: [{ id: 2, name: '103' }],
  teachers: [
    { id: 5, user: { acronym: 'AB' } },
    { id: 6, code: 'XY' },
  ],
} as unknown as EdtEvent;

describe('toEditPopupData', () => {
  it('décrit le cours placé pour la fenêtre de modification', () => {
    const { slot, groupData, weekData } = toEditPopupData(event);
    expect(slot).toMatchObject({
      id: 7,
      timetableId: 7,
      hours: 1.5,
      type: SlotType.TD,
      isEvaluation: true,
      isExtraTimeIncluded: false,
      extraTimeMinutes: 20,
      isNeutralized: false,
      isPostponedCopy: true,
      teacherIds: [5, 6],
      teacherCodes: ['AB', 'XY'],
      assigned_rooms: [{ id: 2, name: '103' }],
      weekId: 3,
      start: '10:00',
      day: 1,
      groupId: 4,
    });
    expect(groupData).toMatchObject({ promotionId: 1, type: SlotType.TD });
    expect(weekData).toMatchObject({ id: 3 });
  });
});
