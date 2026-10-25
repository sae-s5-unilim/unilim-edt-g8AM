import type { TeacherYearService } from '@unilim-edt/shared';
import { describe, expect, it } from 'vitest';
import {
  formatHours,
  progressPercent,
  serviceTotals,
  teachingCode,
  visibleTeachers,
} from './serviceRows';

const teacher = (over: Partial<TeacherYearService>): TeacherYearService => ({
  teacherId: 1,
  acronym: 'JL',
  firstName: 'Judith',
  lastName: 'Lenoir',
  status: 'STAFF',
  dueHours: 384,
  hours: { CM: 0, TD: 0, TP: 0, SAE: 0, total: 0, equivalentTd: 0 },
  serviceEquivalentTd: 0,
  extraHours: 0,
  teachings: [],
  weeks: [],
  ...over,
});

describe('teachingCode', () => {
  it('garde le premier mot, et écrit une SAÉ « S1.01 »', () => {
    expect(teachingCode('R1.01 Initiation au développement')).toBe('R1.01');
    expect(teachingCode('SAÉ 1.01 Implémentation d’un besoin client')).toBe('S1.01');
    expect(teachingCode('  Anglais ')).toBe('Anglais');
  });
});

describe('progressPercent', () => {
  it('rapporte le service fait au dû, sans dû il ne dit rien', () => {
    expect(progressPercent(teacher({ dueHours: 192, serviceEquivalentTd: 96 }))).toBe(50);
    expect(progressPercent(teacher({ dueHours: null, serviceEquivalentTd: 40 }))).toBeNull();
  });
});

describe('visibleTeachers', () => {
  const lenoir = teacher({
    teacherId: 1,
    hours: { CM: 0, TD: 0, TP: 1, SAE: 4, total: 5, equivalentTd: 3.3 },
  });
  const dumont = teacher({
    teacherId: 2,
    acronym: 'LD',
    firstName: 'Léa',
    lastName: 'Dumont',
    status: 'RESEARCHER',
    hours: { CM: 0, TD: 0, TP: 3, SAE: 0, total: 3, equivalentTd: 2 },
  });

  it('filtre par nom, trigramme et statut', () => {
    const all = [lenoir, dumont];
    const sort = { key: 'name' as const, direction: 1 as const };
    expect(
      visibleTeachers(all, { query: 'léa', status: '' }, sort).map((t) => t.teacherId),
    ).toEqual([2]);
    expect(visibleTeachers(all, { query: 'jl', status: '' }, sort).map((t) => t.teacherId)).toEqual(
      [1],
    );
    expect(
      visibleTeachers(all, { query: '', status: 'STAFF' }, sort).map((t) => t.teacherId),
    ).toEqual([1]);
  });

  it('trie par nom ou par heures, la SAÉ comptée avec le TP', () => {
    const all = [lenoir, dumont];
    expect(
      visibleTeachers(all, { query: '', status: '' }, { key: 'name', direction: 1 }).map(
        (t) => t.lastName,
      ),
    ).toEqual(['Dumont', 'Lenoir']);
    expect(
      visibleTeachers(all, { query: '', status: '' }, { key: 'TP', direction: -1 }).map(
        (t) => t.teacherId,
      ),
    ).toEqual([1, 2]);
  });
});

describe('serviceTotals', () => {
  it('additionne le service, le dû et les heures complémentaires', () => {
    const totals = serviceTotals([
      teacher({ serviceEquivalentTd: 400, dueHours: 384, extraHours: 16 }),
      teacher({ serviceEquivalentTd: 20.5, dueHours: null, extraHours: null }),
    ]);
    expect(totals).toEqual({ equivalentTd: 420.5, due: 384, extra: 16, overCount: 1 });
  });
});

describe('formatHours', () => {
  it('écrit les heures à la française', () => {
    expect(formatHours(4.5)).toBe('4,5');
    expect(formatHours(12)).toBe('12');
  });
});
