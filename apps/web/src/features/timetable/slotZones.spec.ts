import { describe, expect, it } from 'vitest';
import { matchingRanges } from './slotZones';

const minutes = (time: string): number => {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
};

describe('matchingRanges', () => {
  it('fusionne les créneaux voisins en une seule zone', () => {
    const free = new Set(['08:00', '08:30', '09:00', '14:00']);

    expect(matchingRanges(0, (time) => free.has(time))).toEqual([
      { start: minutes('08:00'), end: minutes('09:30') },
      { start: minutes('14:00'), end: minutes('14:30') },
    ]);
  });

  it('va jusqu’au dernier début de la journée : 19:00 en semaine, 12:30 le samedi', () => {
    expect(matchingRanges(4, () => true)).toEqual([
      { start: minutes('08:00'), end: minutes('19:30') },
    ]);
    expect(matchingRanges(5, () => true)).toEqual([
      { start: minutes('08:00'), end: minutes('13:00') },
    ]);
  });

  it('ne renvoie rien quand aucun créneau ne convient', () => {
    expect(matchingRanges(2, () => false)).toEqual([]);
  });
});
