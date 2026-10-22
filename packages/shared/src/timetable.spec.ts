import { describe, expect, it } from 'vitest';
import { updateTimetableEntrySchema } from './timetable.js';

describe('updateTimetableEntrySchema : public du cours (#165)', () => {
  it('accepte un changement de groupe', () => {
    expect(updateTimetableEntrySchema.safeParse({ groupId: 3, subgroupId: null }).success).toBe(
      true,
    );
  });

  it('accepte un changement de sous-groupe', () => {
    expect(updateTimetableEntrySchema.safeParse({ groupId: null, subgroupId: 5 }).success).toBe(
      true,
    );
  });

  it('accepte la promotion entière : les deux à null', () => {
    expect(updateTimetableEntrySchema.safeParse({ groupId: null, subgroupId: null }).success).toBe(
      true,
    );
  });

  it('refuse un groupe et un sous-groupe en même temps', () => {
    const result = updateTimetableEntrySchema.safeParse({ groupId: 3, subgroupId: 5 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        'Un cours vise un groupe ou un sous-groupe, pas les deux.',
      );
    }
  });

  it('refuse un identifiant qui n’est pas un entier positif', () => {
    expect(updateTimetableEntrySchema.safeParse({ groupId: 0 }).success).toBe(false);
    expect(updateTimetableEntrySchema.safeParse({ subgroupId: 'abc' }).success).toBe(false);
  });

  it('laisse le public inchangé quand il n’est pas envoyé', () => {
    const result = updateTimetableEntrySchema.safeParse({ durationMinutes: 90 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect('groupId' in result.data).toBe(false);
      expect('subgroupId' in result.data).toBe(false);
    }
  });
});
