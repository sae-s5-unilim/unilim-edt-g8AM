import { describe, expect, it } from 'vitest';
import {
  currentWeekIndex,
  hasDates,
  localIsoDate,
  openingWeekIndex,
  weekNumberFromQuery,
} from './currentWeek';

// S1 à S3 de 2024-2025 avec une rentrée au 2 septembre, puis S15 après les vacances de Noël.
const weeks = [
  { week_number: 1, startDate: '2024-09-02', endDate: '2024-09-07' },
  { week_number: 2, startDate: '2024-09-09', endDate: '2024-09-14' },
  { week_number: 14, startDate: '2024-12-16', endDate: '2024-12-21' },
  { week_number: 15, startDate: '2025-01-06', endDate: '2025-01-11' },
];
const undated = [1, 2, 3].map((week_number) => ({ week_number, startDate: null, endDate: null }));

describe('currentWeekIndex', () => {
  it('trouve la semaine qui contient la date du jour', () => {
    expect(currentWeekIndex(weeks, '2024-09-10')).toBe(1);
    expect(currentWeekIndex(weeks, '2024-09-14')).toBe(1);
  });

  it('prend la semaine suivante un dimanche ou pendant les vacances', () => {
    expect(currentWeekIndex(weeks, '2024-09-15')).toBe(2);
    expect(currentWeekIndex(weeks, '2024-12-24')).toBe(3);
  });

  it('ne trouve rien avant la rentrée, après la dernière semaine ou sans dates', () => {
    expect(currentWeekIndex(weeks, '2024-08-30')).toBe(-1);
    expect(currentWeekIndex(weeks, '2025-01-12')).toBe(-1);
    expect(currentWeekIndex(undated, '2024-09-10')).toBe(-1);
  });
});

describe('openingWeekIndex', () => {
  it('ouvre sur la semaine demandée dans l’adresse', () => {
    expect(openingWeekIndex(weeks, '2024-09-10', 14)).toBe(2);
  });

  it('ignore une semaine demandée qui n’existe pas', () => {
    expect(openingWeekIndex(weeks, '2024-09-10', 99)).toBe(1);
  });

  it('ouvre sur la semaine en cours, sinon sur la première', () => {
    expect(openingWeekIndex(weeks, '2024-12-24')).toBe(3);
    expect(openingWeekIndex(weeks, '2026-11-25')).toBe(0);
    expect(openingWeekIndex(weeks, '2024-08-30')).toBe(0);
    expect(openingWeekIndex(undated, '2024-09-10')).toBe(0);
    expect(openingWeekIndex([], '2024-09-10')).toBe(0);
  });
});

describe('outils', () => {
  it('écrit la date du jour du navigateur sans passer par UTC', () => {
    expect(localIsoDate(new Date(2024, 0, 5, 23, 30))).toBe('2024-01-05');
  });

  it('demande des dates à toutes les semaines', () => {
    expect(hasDates(weeks)).toBe(true);
    expect(hasDates([weeks[0], undated[0]])).toBe(false);
    expect(hasDates([])).toBe(false);
  });

  it('lit le numéro de semaine de l’adresse', () => {
    expect(weekNumberFromQuery('24')).toBe(24);
    expect(weekNumberFromQuery(['7', '8'])).toBe(7);
    expect(weekNumberFromQuery('0')).toBeNull();
    expect(weekNumberFromQuery('abc')).toBeNull();
    expect(weekNumberFromQuery(undefined)).toBeNull();
  });
});
