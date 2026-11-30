import { describe, expect, it } from 'vitest';
import type { CsvImportResult, SkippedSlot } from '@unilim-edt/shared';
import { buildCsvImportReport, formatDuration } from './csvImportReport';

const skipped = (overrides: Partial<SkippedSlot>): SkippedSlot => ({
  weekName: 'S5',
  teachingCode: 'R2.01',
  teachingTitle: 'Développement web',
  courseType: 'TP',
  audience: 'G1A',
  durationMinutes: 90,
  teacherName: 'Anne Bec',
  reason: 'Le sous-groupe G1A aurait 58 h de cours prévus cette semaine.',
  ...overrides,
});

const result = (skippedSlots: SkippedSlot[], importedCount = 12): CsvImportResult => ({
  success: true,
  importedCount,
  weeksImpacted: 2,
  createdTeachings: [],
  skippedSlots,
});

describe('formatDuration', () => {
  it('écrit les durées en heures et minutes', () => {
    expect(formatDuration(90)).toBe('1 h 30');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(45)).toBe('45 min');
  });
});

describe('buildCsvImportReport', () => {
  it('ne montre rien quand tout est importé', () => {
    expect(buildCsvImportReport(result([]))).toBeNull();
  });

  it('compte les cours importés et non importés', () => {
    const report = buildCsvImportReport(result([skipped({}), skipped({})], 1));
    expect(report?.importedBadge).toBe('1 importé');
    expect(report?.skippedBadge).toBe('2 non importés');
  });

  it('décrit un cours : enseignement, type, public, durée, enseignant, raison', () => {
    const row = buildCsvImportReport(result([skipped({})]))?.weeks[0]?.rows[0];
    expect(row?.label).toBe('R2.01 Développement web');
    expect(row?.detail).toBe('TP · G1A · 1 h 30 · Anne Bec');
    expect(row?.reason).toContain('58 h');
  });

  it('omet l’enseignant absent', () => {
    const row = buildCsvImportReport(result([skipped({ teacherName: null })]))?.weeks[0]?.rows[0];
    expect(row?.detail).toBe('TP · G1A · 1 h 30');
  });

  it('groupe par semaine, S5 avant S10, en gardant l’ordre du fichier', () => {
    const report = buildCsvImportReport(
      result([
        skipped({ weekName: 'S10', teachingCode: 'A' }),
        skipped({ weekName: 'S5', teachingCode: 'B' }),
        skipped({ weekName: 'S5', teachingCode: 'C' }),
      ]),
    );
    expect(report?.weeks.map((week) => week.weekName)).toEqual(['S5', 'S10']);
    expect(report?.weeks[0]?.rows.map((row) => row.label.split(' ')[0])).toEqual(['B', 'C']);
  });
});
