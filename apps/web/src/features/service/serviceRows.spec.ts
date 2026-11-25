import type { TeacherYearService } from '@unilim-edt/shared';
import { describe, expect, it } from 'vitest';
import {
  busyWeekNumbers,
  formatHours,
  heatLevel,
  progressPercent,
  serviceSummary,
  serviceTotals,
  teachingCode,
  teachingOptions,
  visibleTeachers,
  weekRanges,
  weekReport,
  weekRows,
} from './serviceRows';

const teacher = (over: Partial<TeacherYearService>): TeacherYearService => ({
  teacherId: 1,
  acronym: 'JL',
  firstName: 'Judith',
  lastName: 'Lenoir',
  category: { id: 1, name: 'Enseignant', dueHours: 396 },
  dueHours: 396,
  adjustments: [],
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
    category: { id: 2, name: 'Enseignant-chercheur', dueHours: 184 },
    hours: { CM: 0, TD: 0, TP: 3, SAE: 0, total: 3, equivalentTd: 2 },
  });

  it('filtre par nom, trigramme et statut', () => {
    const all = [lenoir, dumont];
    const sort = { key: 'name' as const, direction: 1 as const };
    expect(
      visibleTeachers(all, { query: 'léa', categoryId: '' }, sort).map((t) => t.teacherId),
    ).toEqual([2]);
    expect(
      visibleTeachers(all, { query: 'jl', categoryId: '' }, sort).map((t) => t.teacherId),
    ).toEqual([1]);
    expect(
      visibleTeachers(all, { query: '', categoryId: 1 }, sort).map((t) => t.teacherId),
    ).toEqual([1]);
  });

  it('trie par nom ou par heures, la SAÉ comptée avec le TP', () => {
    const all = [lenoir, dumont];
    expect(
      visibleTeachers(all, { query: '', categoryId: '' }, { key: 'name', direction: 1 }).map(
        (t) => t.lastName,
      ),
    ).toEqual(['Dumont', 'Lenoir']);
    expect(
      visibleTeachers(all, { query: '', categoryId: '' }, { key: 'TP', direction: -1 }).map(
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

describe('weekRows et serviceSummary', () => {
  const yearWeeks = [1, 2, 3].map((n) => ({ weekId: 10 + n, weekNumber: n, weekName: `S${n}` }));
  const week = (n: number, eq: number) => ({
    weekId: 10 + n,
    weekNumber: n,
    weekName: `S${n}`,
    hours: { CM: 0, TD: eq, TP: 0, SAE: 0, total: eq, equivalentTd: eq },
    teachings: [{ teachingId: 1, equivalentTd: eq }],
  });

  it('garde toutes les semaines, cumule, et repère la semaine du dépassement', () => {
    const t = teacher({
      dueHours: 5,
      serviceEquivalentTd: 8,
      extraHours: 3,
      weeks: [week(1, 4), week(3, 4)],
    });
    const rows = weekRows(t, yearWeeks);
    expect(rows.map((r) => [r.weekNumber, r.equivalentTd, r.cumulative, r.crossesDue])).toEqual([
      [1, 4, 4, false],
      [2, 0, 4, false],
      [3, 4, 8, true],
    ]);
    expect(serviceSummary(t, rows)).toBe(
      'Dépassement de 3 h par rapport au service dû, atteint en semaine 3 : heures complémentaires.',
    );
  });

  it('dit ce qui reste, ou qu’il n’y a pas de service dû', () => {
    const inside = teacher({ dueHours: 192, serviceEquivalentTd: 100.5, extraHours: 0 });
    expect(serviceSummary(inside, [])).toBe('Dans le service dû : reste 91,5 h équivalent TD.');
    const contractor = teacher({
      category: { id: 3, name: 'Vacataire', dueHours: null },
      dueHours: null,
      serviceEquivalentTd: 12,
      extraHours: null,
    });
    expect(serviceSummary(contractor, [])).toBe('Pas de service dû : 12 h équivalent TD faites.');
  });
});

describe('weekRanges', () => {
  it('regroupe les semaines qui se suivent', () => {
    expect(weekRanges([2, 5, 6, 7, 8, 38])).toBe('2, 5 à 8, 38');
    expect(weekRanges([3, 4])).toBe('3, 4');
    expect(weekRanges([])).toBe('');
  });
});

describe('weekReport', () => {
  const week = (n: number, eq: number) => ({
    weekId: 10 + n,
    weekNumber: n,
    weekName: `S${n}`,
    hours: { CM: 0, TD: eq, TP: 0, SAE: 0, total: eq, equivalentTd: eq },
    teachings: [{ teachingId: 1, equivalentTd: eq }],
  });
  const a = teacher({ teacherId: 1, weeks: [week(1, 2), week(2, 6)] });
  const b = teacher({ teacherId: 2, weeks: [week(2, 9)] });
  const c = teacher({ teacherId: 3, weeks: [week(1, 3)] });

  it('sépare qui a eu cours de qui n’en a pas eu, avec le cumul à la fin de la semaine', () => {
    const report = weekReport([a, b, c], 2);
    expect(
      report.active.map((r) => [r.teacher.teacherId, r.week?.hours.equivalentTd, r.cumulative]),
    ).toEqual([
      [2, 9, 9],
      [1, 6, 8],
    ]);
    expect(report.idle.map((t) => t.teacherId)).toEqual([3]);
  });

  it('liste les semaines avec cours, et gradue la vue d’ensemble', () => {
    expect(busyWeekNumbers([a, b, c])).toEqual([1, 2]);
    expect([0, 2, 5, 9, 12].map(heatLevel)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('teachingOptions', () => {
  const ressource = (teachingId: number, title: string, promotions: string[]) => ({
    teachingId,
    title,
    apogeeCode: '',
    promotions,
    hours: { CM: 0, TD: 0, TP: 0, SAE: 0, total: 0, equivalentTd: 0 },
    planned: [],
    otherTeachers: [],
  });

  it('regroupe les ressources par promotion, sans doublon, triées par code', () => {
    const groups = teachingOptions([
      teacher({
        teachings: [ressource(2, 'R1.10 Anglais', ['BUT1']), ressource(9, 'R3.01 Web', ['BUT2'])],
      }),
      teacher({
        teachings: [ressource(1, 'R1.02 Web', ['BUT1']), ressource(5, 'R4.01 Archi', [])],
      }),
      teacher({ teachings: [ressource(2, 'R1.10 Anglais', ['BUT1'])] }),
    ]);
    expect(groups.map((g) => [g.promotion, g.options.map((o) => o.code)])).toEqual([
      ['BUT1', ['R1.02', 'R1.10']],
      ['BUT2', ['R3.01']],
      ['Sans cours placé', ['R4.01']],
    ]);
  });

  it("range une ressource de plusieurs promotions sous la première dans l'ordre français", () => {
    const groups = teachingOptions([
      teacher({ teachings: [ressource(3, 'R5.01 Projet', ['Zéphyr', 'Énergie'])] }),
    ]);
    expect(groups.map((g) => g.promotion)).toEqual(['Énergie']);
  });
});
