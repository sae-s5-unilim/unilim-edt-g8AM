import { describe, expect, it } from 'vitest';
import { PeriodType } from '@/types/models/periods';
import { periodChoices, periodNumbersLabel } from './periodChoices';

const semesters = [365, 366, 367, 368, 369, 370].map((id, i) => ({
  id,
  name: `Semestre ${i + 1}`,
  type: PeriodType.SEMESTER,
}));

describe('periodChoices', () => {
  it('garde les identifiants de l’année affichée, pas ceux de la première année', () => {
    const choices = periodChoices(semesters);
    expect(choices.map((c) => c.id)).toEqual([365, 366, 367, 368, 369, 370]);
  });

  it('nomme les semestres avec leur année de BUT', () => {
    expect(periodChoices(semesters).map((c) => c.name)).toEqual([
      'Année 1 - Semestre 1',
      'Année 1 - Semestre 2',
      'Année 2 - Semestre 3',
      'Année 2 - Semestre 4',
      'Année 3 - Semestre 5',
      'Année 3 - Semestre 6',
    ]);
  });

  it('garde le nom des trimestres', () => {
    const trimesters = [7, 8, 9].map((id, i) => ({
      id,
      name: `Trimestre ${i + 1}`,
      type: PeriodType.TRIMESTER,
    }));
    expect(periodChoices(trimesters).map((c) => c.name)).toEqual([
      'Trimestre 1',
      'Trimestre 2',
      'Trimestre 3',
    ]);
  });

  it('ne propose rien pour une année sans période', () => {
    expect(periodChoices([])).toEqual([]);
  });
});

describe('periodNumbersLabel', () => {
  const choices = periodChoices(semesters);

  it('affiche le numéro de la période et non son identifiant', () => {
    expect(periodNumbersLabel([367], choices)).toBe('3');
  });

  it('relie les périodes d’un enseignement sur toute l’année', () => {
    expect(periodNumbersLabel([366, 365], choices)).toBe('1-2');
  });

  it('affiche un tiret sans période connue dans l’année', () => {
    expect(periodNumbersLabel([], choices)).toBe('–');
    expect(periodNumbersLabel([1], choices)).toBe('–');
  });
});
