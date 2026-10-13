import { describe, expect, it } from 'vitest';
import type { TeacherHoursRow } from '@unilim-edt/shared';
import { buildTeacherHoursCsv } from './statsExport';

const mockRow = (overrides: Partial<TeacherHoursRow> = {}): TeacherHoursRow => ({
  teacherId: 1,
  acronym: 'DUPONT',
  firstName: 'Jean',
  lastName: 'Dupont',
  weekId: 10,
  weekNumber: 36,
  weekName: 'Semaine 36',
  teachingId: 5,
  teachingTitle: 'Algo',
  apogeeCode: 'R101',
  courseType: 'CM',
  weekday: 'MONDAY',
  durationMinutes: 90, // 1.5 h
  ...overrides,
});

describe('buildTeacherHoursCsv', () => {
  it('génère un export mono-année avec les 6 colonnes standard et le formatage Excel FR', () => {
    const data = [
      {
        yearId: 1,
        yearName: '2024-2025',
        rows: [
          mockRow({ acronym: 'DUPONT', weekNumber: 36, courseType: 'CM', durationMinutes: 90 }),
          mockRow({ acronym: 'DUPONT', weekNumber: 36, courseType: 'TD', durationMinutes: 120 }),
          mockRow({ acronym: 'MARTIN', weekNumber: 36, courseType: 'TP', durationMinutes: 180 }),
        ],
      },
    ];

    const result = buildTeacherHoursCsv(data);

    expect(result.headers).toEqual([
      'Enseignant',
      'Semaine',
      'Heures CM',
      'Heures TD',
      'Heures TP',
      'Total Heures Dues',
    ]);
    expect(result.rows).toHaveLength(2);
    expect(result.filename).toBe('heures_enseignants_2024-2025.csv');
    expect(result.csvContent.startsWith('\uFEFF')).toBe(true);

    const lines = result.csvContent.replace('\uFEFF', '').split('\r\n');
    expect(lines[0]).toBe('Enseignant;Semaine;Heures CM;Heures TD;Heures TP;Total Heures Dues');
    // DUPONT: 1.50 h CM, 2.00 h TD, 0.00 h TP, total 3.50 h
    expect(lines[1]).toBe('"DUPONT";"S36";1,50;2,00;0,00;3,50');
    // MARTIN: 0.00 h CM, 0.00 h TD, 3.00 h TP, total 3.00 h
    expect(lines[2]).toBe('"MARTIN";"S36";0,00;0,00;3,00;3,00');
  });

  it('ajoute les numéros de semaines dans le nom de fichier si des semaines filtrées sont fournies', () => {
    const data = [
      {
        yearId: 1,
        yearName: '2024-2025',
        rows: [mockRow({ weekNumber: 36 })],
      },
    ];

    const result = buildTeacherHoursCsv(data, { filteredWeekNumbers: [36, 37] });

    expect(result.filename).toBe('heures_enseignants_2024-2025_S36_S37.csv');
  });

  it('génère un export multi-années avec la colonne Année et le nom de fichier multi-années', () => {
    const data = [
      {
        yearId: 1,
        yearName: '2023-2024',
        rows: [
          mockRow({ acronym: 'DUPONT', weekNumber: 36, courseType: 'CM', durationMinutes: 60 }),
        ],
      },
      {
        yearId: 2,
        yearName: '2024-2025',
        rows: [
          mockRow({ acronym: 'DUPONT', weekNumber: 36, courseType: 'TD', durationMinutes: 120 }),
        ],
      },
    ];

    const result = buildTeacherHoursCsv(data);

    expect(result.headers).toEqual([
      'Année',
      'Enseignant',
      'Semaine',
      'Heures CM',
      'Heures TD',
      'Heures TP',
      'Total Heures Dues',
    ]);
    expect(result.filename).toBe('heures_enseignants_multi_annees.csv');
    expect(result.rows).toHaveLength(2);

    const lines = result.csvContent.replace('\uFEFF', '').split('\r\n');
    expect(lines[1]).toBe('"2023-2024";"DUPONT";"S36";1,00;0,00;0,00;1,00');
    expect(lines[2]).toBe('"2024-2025";"DUPONT";"S36";0,00;2,00;0,00;2,00');
  });

  it('échappe correctement les guillemets doubles dans les noms d’enseignants et d’années', () => {
    const data = [
      {
        yearId: 1,
        yearName: 'Année "Test"',
        rows: [
          mockRow({
            acronym: 'O"CONNOR',
            weekNumber: 1,
            courseType: 'CM',
            durationMinutes: 60,
          }),
        ],
      },
      {
        yearId: 2,
        yearName: 'Autre',
        rows: [],
      },
    ];

    const result = buildTeacherHoursCsv(data);
    const lines = result.csvContent.replace('\uFEFF', '').split('\r\n');
    expect(lines[1]).toContain('"Année ""Test"""');
    expect(lines[1]).toContain('"O""CONNOR"');
  });

  it('ignore les cours avec une durée nulle ou négative et gère les listes vides', () => {
    const data = [
      {
        yearId: 1,
        yearName: '2024-2025',
        rows: [mockRow({ durationMinutes: 0 }), mockRow({ durationMinutes: -30 })],
      },
    ];

    const result = buildTeacherHoursCsv(data);
    expect(result.totalHoursRows).toBe(0);
    expect(result.rows).toHaveLength(0);
    expect(result.csvContent).toBe('');
  });
});
