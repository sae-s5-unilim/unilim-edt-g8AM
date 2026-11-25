import { describe, expect, it } from 'vitest';
import {
  computeEasterDate,
  getDefaultVacationsForZone,
  getDefaultZoneAVacations,
  getFrenchPublicHolidays,
} from './jours-feries-vacances';

describe('computeEasterDate', () => {
  it.each([
    [2024, { month: 3, day: 31 }],
    [2025, { month: 4, day: 20 }],
    [2026, { month: 4, day: 5 }],
    [2038, { month: 4, day: 25 }],
  ])('donne Pâques %i', (year, expected) => {
    expect(computeEasterDate(year)).toEqual(expected);
  });
});

describe('getFrenchPublicHolidays', () => {
  it('donne les 11 jours fériés, dont ceux qui dépendent de Pâques', () => {
    const holidays = getFrenchPublicHolidays(2026);
    expect(Object.keys(holidays)).toHaveLength(11);
    expect(holidays['2026-01-01']).toBe('1er janvier (Jour de l’An)');
    expect(holidays['2026-04-06']).toBe('Lundi de Pâques');
    expect(holidays['2026-05-14']).toBe('Ascension');
    expect(holidays['2026-05-25']).toBe('Lundi de Pentecôte');
  });
});

describe('getDefaultVacationsForZone', () => {
  const byName = (zone: string, startYear: number, endYear: number) =>
    Object.fromEntries(
      getDefaultVacationsForZone(zone, startYear, endYear).map((v) => [v.name, v]),
    );

  it('prend les dates publiées quand l’année scolaire est connue', () => {
    const vacations = byName('Zone B', 2025, 2026);
    expect(vacations['Vacances de la Toussaint']).toMatchObject({
      startDate: '2025-10-18',
      endDate: '2025-11-02',
    });
    expect(vacations['Vacances de Noël']).toMatchObject({
      startDate: '2025-12-20',
      endDate: '2026-01-04',
    });
    expect(vacations["Vacances d'Hiver (Zone B)"]).toMatchObject({
      startDate: '2026-02-14',
      endDate: '2026-03-01',
    });
    expect(vacations["Pont de l'Ascension"]).toMatchObject({
      startDate: '2026-05-13',
      endDate: '2026-05-17',
    });
  });

  it('reprend les dates habituelles de la zone pour une autre année', () => {
    const vacations = byName('Corse', 2030, 2031);
    expect(vacations['Vacances de Noël']).toMatchObject({
      startDate: '2030-12-20',
      endDate: '2031-01-04',
    });
    expect(vacations['Vacances de Printemps (Corse)']).toMatchObject({
      startDate: '2031-04-11',
      endDate: '2031-04-26',
    });
  });

  it('reconnaît la zone écrite autrement, et vaut la Zone A sans zone connue', () => {
    expect(byName('c', 2025, 2026)["Vacances d'Hiver (c)"]?.startDate).toBe('2026-02-21');
    expect(byName('', 2025, 2026)["Vacances d'Hiver (Zone A)"]?.startDate).toBe('2026-02-07');
    expect(byName('Zone X', 2025, 2026)["Vacances d'Hiver (Zone X)"]?.startDate).toBe('2026-02-07');
  });

  it('getDefaultZoneAVacations est la Zone A', () => {
    expect(getDefaultZoneAVacations(2024, 2025)).toEqual(
      getDefaultVacationsForZone('Zone A', 2024, 2025),
    );
  });
});
