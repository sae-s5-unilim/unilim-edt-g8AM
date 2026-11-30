import { describe, expect, it } from 'vitest';
import { reservedMinutes, tiersTempsMarks } from './tiersTempsMarks';

describe('tiersTempsMarks', () => {
  it('ne marque rien sur un cours ordinaire', () => {
    expect(tiersTempsMarks({ duration: 120, is_evaluation: false })).toBeNull();
    expect(reservedMinutes({ duration: 120, is_evaluation: false })).toBe(120);
  });

  it('tiers temps ajouté : le trait à la fin de la durée, le tiers temps après', () => {
    const event = { duration: 120, is_evaluation: true, is_extra_time_included: false };
    expect(tiersTempsMarks(event)).toEqual({ withoutMinutes: 120, withMinutes: 160 });
    expect(reservedMinutes(event)).toBe(180);
  });

  it('tiers temps compris : le trait avant la fin, le tiers temps jusqu’à la fin du bloc', () => {
    const event = { duration: 120, is_evaluation: true, is_extra_time_included: true };
    expect(tiersTempsMarks(event)).toEqual({ withoutMinutes: 90, withMinutes: 120 });
    expect(reservedMinutes(event)).toBe(120);
  });

  it('reprend le tiers temps saisi à la main', () => {
    const event = {
      duration: 120,
      is_evaluation: true,
      is_extra_time_included: false,
      extra_time_minutes: 20,
    };
    expect(tiersTempsMarks(event)).toEqual({ withoutMinutes: 120, withMinutes: 140 });
    expect(reservedMinutes(event)).toBe(150);
  });
});
