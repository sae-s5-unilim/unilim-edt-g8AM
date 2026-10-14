import { describe, expect, it } from 'vitest';
import { toUnavailableRanges } from './availability';

const date = (time: string): Date => new Date(`1970-01-01T${time}:00.000Z`);
const rule = (kind: string, start: string, end: string) => ({
  kind,
  startTime: date(start),
  endTime: date(end),
});

describe('toUnavailableRanges', () => {
  it('fusionne les plages disponibles adjacentes', () => {
    expect(
      toUnavailableRanges([
        rule('AVAILABLE', '08:00', '10:00'),
        rule('AVAILABLE', '10:00', '12:00'),
      ]),
    ).toEqual([{ start: 720, end: 1170 }]);
  });

  it('transforme les plages disponibles des salles comme celles des enseignants', () => {
    expect(toUnavailableRanges([rule('AVAILABLE', '14:00', '16:00')])).toEqual([
      { start: 480, end: 840 },
      { start: 960, end: 1170 },
    ]);
  });

  it('conserve les plages explicitement indisponibles', () => {
    expect(toUnavailableRanges([rule('UNAVAILABLE', '14:00', '16:00')])).toEqual([
      { start: 840, end: 960 },
    ]);
  });
});
