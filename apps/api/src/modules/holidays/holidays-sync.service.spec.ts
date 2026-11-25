import { describe, expect, it } from 'vitest';
import { calendarEntries, civilYearsOf } from './holidays-sync.service';

describe('civilYearsOf', () => {
  it('lit les années dans le nom de l’année universitaire', () => {
    expect(civilYearsOf('2025-2026', null)).toEqual({ startYear: 2025, endYear: 2026 });
    expect(civilYearsOf('BUT 2027 / 2028', null)).toEqual({ startYear: 2027, endYear: 2028 });
  });

  it('se rabat sur la date de rentrée, puis sur 2024', () => {
    expect(civilYearsOf('Année test', new Date('2030-09-02T00:00:00.000Z'))).toEqual({
      startYear: 2030,
      endYear: 2031,
    });
    expect(civilYearsOf('Année test', null)).toEqual({ startYear: 2024, endYear: 2025 });
  });
});

describe('calendarEntries', () => {
  it('garde les jours fériés de septembre à août, puis ajoute les vacances', () => {
    const entries = calendarEntries(
      {
        '2025-08-15': 'Assomption 2025',
        '2025-11-01': 'Toussaint',
        '2026-08-31': 'Dernier jour',
        '2026-09-01': 'Hors année',
      },
      [{ name: 'Noël', startDate: '2025-12-20', endDate: '2026-01-04' }],
      2025,
      2026,
    );
    expect(entries).toEqual([
      { name: 'Toussaint', startDate: '2025-11-01', endDate: '2025-11-01', isVacation: false },
      { name: 'Dernier jour', startDate: '2026-08-31', endDate: '2026-08-31', isVacation: false },
      { name: 'Noël', startDate: '2025-12-20', endDate: '2026-01-04', isVacation: true },
    ]);
  });
});
