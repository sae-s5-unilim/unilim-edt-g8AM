import { describe, expect, it } from 'vitest';
import { monthLabel, parseSearchDate, searchWeeks, shortDate, weekRows } from './weekPicker';

// 2024-2025, rentrée au 2 septembre : S7 juste avant la Toussaint, S8 à la reprise.
const weeks = [
  { week_number: 1, startDate: '2024-09-02', endDate: '2024-09-07' },
  { week_number: 2, startDate: '2024-09-09', endDate: '2024-09-14' },
  { week_number: 7, startDate: '2024-10-14', endDate: '2024-10-19' },
  { week_number: 8, startDate: '2024-11-04', endDate: '2024-11-09' },
  { week_number: 12, startDate: '2024-12-02', endDate: '2024-12-07' },
  { week_number: 24, startDate: '2025-03-24', endDate: '2025-03-29' },
];
const vacations = [
  { name: 'Vacances de la Toussaint', startDate: '2024-10-19', endDate: '2024-11-03' },
  { name: 'Vacances de Noël', startDate: '2024-12-21', endDate: '2025-01-05' },
];
const undated = [1, 2, 12].map((week_number) => ({ week_number }));

describe('parseSearchDate', () => {
  it('lit une date en chiffres ou en lettres, avec ou sans année', () => {
    expect(parseSearchDate('24/03', '2024-09-02')).toBe('2025-03-24');
    expect(parseSearchDate('5/9', '2024-09-02')).toBe('2024-09-05');
    expect(parseSearchDate('24.03.25', '2024-09-02')).toBe('2025-03-24');
    expect(parseSearchDate('24 mars', '2024-09-02')).toBe('2025-03-24');
    expect(parseSearchDate('3 Fevrier 2025', '2024-09-02')).toBe('2025-02-03');
  });

  it('refuse ce qui n’est pas une date', () => {
    expect(parseSearchDate('31/02', '2024-09-02')).toBeNull();
    expect(parseSearchDate('12/13', '2024-09-02')).toBeNull();
    expect(parseSearchDate('3 ma', '2024-09-02')).toBeNull();
    expect(parseSearchDate('bonjour', '2024-09-02')).toBeNull();
  });
});

describe('searchWeeks', () => {
  it('renvoie toutes les semaines sans recherche', () => {
    expect(searchWeeks(weeks, '  ', vacations).indices).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('cherche par nom de semaine', () => {
    expect(searchWeeks(weeks, 'S12', vacations).indices).toEqual([4]);
    expect(searchWeeks(weeks, 'semaine 2', vacations).indices).toEqual([1, 5]);
    expect(searchWeeks(undated, '12', []).indices).toEqual([2]);
  });

  it('cherche par date', () => {
    expect(searchWeeks(weeks, '26/03', vacations)).toEqual({
      indices: [5],
      message: 'Le 26/03/2025 tombe en S24.',
    });
  });

  it('donne la semaine de reprise pour une date de vacances', () => {
    expect(searchWeeks(weeks, '25 octobre', vacations)).toEqual({
      indices: [3],
      message: 'Le 25/10/2024 : Vacances de la Toussaint. Semaine de reprise :',
    });
  });

  it('dit quand la date est hors de l’année ou que les semaines n’ont pas de date', () => {
    expect(searchWeeks(weeks, '15/04', vacations).indices).toEqual([]);
    expect(searchWeeks(weeks, '15/04', vacations).message).toBe(
      'Le 15/04/2025 est en dehors de l’année.',
    );
    expect(searchWeeks(undated, '12/03', []).message).toMatch(/pas de date/);
  });

  it('cherche par mois, sans accent', () => {
    expect(searchWeeks(weeks, 'decem', vacations).indices).toEqual([4]);
    expect(searchWeeks(weeks, 'mars', vacations).indices).toEqual([5]);
  });

  it('ne trouve rien pour un texte inconnu', () => {
    expect(searchWeeks(weeks, 'xyz', vacations).indices).toEqual([]);
  });
});

describe('weekRows', () => {
  it('ajoute les mois et les vacances qui séparent deux semaines', () => {
    expect(weekRows(weeks, [1, 2, 3, 4], vacations, true)).toEqual([
      { kind: 'month', label: 'septembre 2024' },
      { kind: 'week', index: 1 },
      { kind: 'month', label: 'octobre 2024' },
      { kind: 'week', index: 2 },
      { kind: 'vacation', label: 'Vacances de la Toussaint' },
      { kind: 'month', label: 'novembre 2024' },
      { kind: 'week', index: 3 },
      { kind: 'month', label: 'décembre 2024' },
      { kind: 'week', index: 4 },
    ]);
  });

  it('ne montre que les semaines pendant une recherche ou sans dates', () => {
    expect(weekRows(weeks, [3], vacations, false)).toEqual([{ kind: 'week', index: 3 }]);
    expect(weekRows(undated, [0, 1], [], true)).toEqual([
      { kind: 'week', index: 0 },
      { kind: 'week', index: 1 },
    ]);
  });

  it('formate les dates', () => {
    expect(shortDate('2024-12-24')).toBe('24/12');
    expect(monthLabel('2025-02-03')).toBe('février 2025');
  });
});
