import { describe, expect, it } from 'vitest';
import { PeriodType } from '@/types/models/periods';
import {
  periodChoiceOf,
  promotionChoice,
  promotionOfChoice,
  teachingPeriodIds,
  wholeYearOptions,
  withWholeYearOptions,
} from './teachingPeriods';

const promotions = [
  {
    id: 20,
    name: 'BUT2',
    semesters: [
      { id: 4, semester_number: 4 },
      { id: 3, semester_number: 3 },
    ],
  },
  {
    id: 10,
    name: 'BUT1',
    semesters: [
      { id: 1, semester_number: 1 },
      { id: 2, semester_number: 2 },
    ],
  },
];

describe('teachingPeriodIds', () => {
  it("rend les semestres de la promotion d'un enseignement sur toute l'année", () => {
    const teaching = { semester: null, trimester: null, promotion_id: 20 };
    expect(teachingPeriodIds(teaching, promotions)).toEqual([3, 4]);
  });

  it("rend la période d'un enseignement semestriel", () => {
    expect(teachingPeriodIds({ semester: 2, trimester: null }, promotions)).toEqual([2]);
    expect(teachingPeriodIds({ semester: null, trimester: 5 }, promotions)).toEqual([5]);
  });

  it('ne rend rien pour un enseignement sans période ni promotion connue', () => {
    expect(teachingPeriodIds({ semester: null, trimester: null }, promotions)).toEqual([]);
    expect(
      teachingPeriodIds({ semester: null, trimester: null, promotion_id: 99 }, promotions),
    ).toEqual([]);
  });
});

describe('liste « Période » des formulaires', () => {
  it('reconnaît une promotion choisie', () => {
    expect(promotionOfChoice(promotionChoice(10))).toBe(10);
    expect(promotionOfChoice(3)).toBeNull();
    expect(promotionOfChoice(null)).toBeNull();
  });

  it("propose « BUT1 · toute l'année » par nom de promotion", () => {
    expect(wholeYearOptions(promotions).map((o) => o.label)).toEqual([
      "BUT1 · toute l'année",
      "BUT2 · toute l'année",
    ]);
  });

  it('range les semestres puis les promotions dans deux groupes', () => {
    const options = withWholeYearOptions(
      [{ value: 1, label: 'Semestre 1' }],
      'SEMESTER',
      promotions,
    );
    expect(options.map((o) => [o.group, o.label])).toEqual([
      ['Semestres', 'Semestre 1'],
      ["Toute l'année", "BUT1 · toute l'année"],
      ["Toute l'année", "BUT2 · toute l'année"],
    ]);
  });

  it('garde les semestres seuls, sans groupe, sans promotion', () => {
    const semesters = [{ value: 1, label: 'Semestre 1' }];
    expect(withWholeYearOptions(semesters, 'SEMESTER', [])).toEqual(semesters);
  });

  it("choisit la promotion d'un enseignement sur toute l'année, sinon sa période", () => {
    expect(periodChoiceOf({ promotion_id: 10 })).toBe('promotion-10');
    expect(
      periodChoiceOf({
        period: { id: 2, name: 'S2', type: PeriodType.SEMESTER },
        promotion_id: null,
      }),
    ).toBe(2);
    expect(periodChoiceOf({})).toBeNull();
  });
});
