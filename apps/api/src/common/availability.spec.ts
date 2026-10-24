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

  it('donne la priorité aux règles exceptionnelles sur les règles récurrentes', () => {
    // Prof dispo chaque semaine de 17:30 à 19:30, mais sur la semaine 1 :
    // exceptionnellement dispo de 15:30 à 17:30 et indispo de 17:30 à 19:30.
    // Résultat attendu : indisponible de 08:00 à 15:30 (480..930) et de 17:30 à 19:30 (1050..1170).
    expect(
      toUnavailableRanges([
        { ...rule('AVAILABLE', '17:30', '19:30'), recurrent: true, weekId: 1 },
        { ...rule('AVAILABLE', '15:30', '17:30'), recurrent: false, weekId: 1 },
        { ...rule('UNAVAILABLE', '17:30', '19:30'), recurrent: false, weekId: 1 },
      ]),
    ).toEqual([
      { start: 480, end: 930 },
      { start: 1050, end: 1170 },
    ]);
  });

  it('permet à une disponibilité exceptionnelle de débloquer une indisponibilité récurrente', () => {
    expect(
      toUnavailableRanges([
        { ...rule('UNAVAILABLE', '08:00', '18:00'), recurrent: true, weekId: 1 },
        { ...rule('AVAILABLE', '10:00', '12:00'), recurrent: false, weekId: 1 },
      ]),
    ).toEqual([
      { start: 480, end: 600 },
      { start: 720, end: 1080 },
    ]);
  });
});
