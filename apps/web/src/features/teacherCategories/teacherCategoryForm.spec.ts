import { describe, expect, it } from 'vitest';
import type { TeacherCategory } from '@unilim-edt/shared';
import {
  emptyTeacherCategoryForm,
  formatHours,
  parseTeacherCategoryForm,
  teacherCategoryToForm,
  toTeacherCategoryRow,
  type TeacherCategoryForm,
} from './teacherCategoryForm';

const titulaire: TeacherCategory = {
  id: 1,
  name: 'Enseignant-chercheur',
  dueHours: 192,
  weeklyMaxHours: 35,
  dailyMaxHours: 7,
  maxConsecutiveCourses: 3,
  groupDays: false,
  teacherCount: 4,
};

const vacataire: TeacherCategory = {
  id: 2,
  name: 'Vacataire',
  dueHours: null,
  weeklyMaxHours: 12,
  dailyMaxHours: 6,
  maxConsecutiveCourses: 2,
  groupDays: true,
  teacherCount: 0,
};

const form = (overrides: Partial<TeacherCategoryForm> = {}): TeacherCategoryForm => ({
  ...emptyTeacherCategoryForm(),
  name: 'PRAG',
  ...overrides,
});

describe('formatHours', () => {
  it('écrit les heures avec une virgule décimale', () => {
    expect(formatHours(396)).toBe('396 h');
    expect(formatHours(192.5)).toBe('192,5 h');
  });
});

describe('toTeacherCategoryRow', () => {
  it('met en forme les heures, le regroupement et garde le nombre d’enseignants', () => {
    expect(toTeacherCategoryRow(titulaire)).toEqual({
      id: 1,
      name: 'Enseignant-chercheur',
      dueHours: '192 h',
      weeklyMaxHours: '35 h',
      dailyMaxHours: '7 h',
      maxConsecutiveCourses: '3',
      groupDays: 'non',
      teacherCount: 4,
    });
  });

  it('affiche « aucune » quand la catégorie n’a pas d’heures dues', () => {
    const row = toTeacherCategoryRow(vacataire);
    expect(row.dueHours).toBe('aucune');
    expect(row.groupDays).toBe('oui');
  });
});

describe('formulaire de catégorie', () => {
  it('propose 35 h, 7 h, 3 cours et pas de regroupement pour une nouvelle catégorie', () => {
    expect(emptyTeacherCategoryForm()).toEqual({
      name: '',
      dueHours: null,
      weeklyMaxHours: 35,
      dailyMaxHours: 7,
      maxConsecutiveCourses: 3,
      groupDays: false,
    });
  });

  it('reprend les valeurs d’une catégorie existante', () => {
    expect(teacherCategoryToForm(vacataire)).toEqual({
      name: 'Vacataire',
      dueHours: null,
      weeklyMaxHours: 12,
      dailyMaxHours: 6,
      maxConsecutiveCourses: 2,
      groupDays: true,
    });
  });
});

describe('parseTeacherCategoryForm', () => {
  it('convertit une saisie valide en corps de requête', () => {
    expect(parseTeacherCategoryForm(form({ name: '  PRAG ', dueHours: 384 }))).toEqual({
      ok: true,
      input: {
        name: 'PRAG',
        dueHours: 384,
        weeklyMaxHours: 35,
        dailyMaxHours: 7,
        maxConsecutiveCourses: 3,
        groupDays: false,
      },
    });
  });

  it('traite des heures dues vides comme « aucune »', () => {
    for (const dueHours of [null, '', '   ']) {
      const result = parseTeacherCategoryForm(form({ dueHours }));
      expect(result.ok && result.input.dueHours).toBeNull();
    }
  });

  it('lit les nombres saisis en texte, virgule comprise', () => {
    const result = parseTeacherCategoryForm(
      form({ dueHours: '192,5', weeklyMaxHours: '20', dailyMaxHours: '5' }),
    );
    expect(result).toMatchObject({
      ok: true,
      input: { dueHours: 192.5, weeklyMaxHours: 20, dailyMaxHours: 5 },
    });
  });

  it('exige un nom', () => {
    const result = parseTeacherCategoryForm(form({ name: '  ' }));
    expect(result).toEqual({ ok: false, errors: { name: 'Donnez un nom à la catégorie.' } });
  });

  it('exige les maximums et refuse une saisie illisible', () => {
    const result = parseTeacherCategoryForm(
      form({ weeklyMaxHours: null, dailyMaxHours: '', maxConsecutiveCourses: 'trois' }),
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        weeklyMaxHours: 'Indiquez un nombre.',
        dailyMaxHours: 'Indiquez un nombre.',
        maxConsecutiveCourses: 'Un nombre est attendu.',
      },
    });
  });

  it('donne les bornes du schéma partagé sous le champ', () => {
    const result = parseTeacherCategoryForm(
      form({ weeklyMaxHours: 61, maxConsecutiveCourses: 0, dueHours: -1 }),
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        weeklyMaxHours: 'Au plus 60.',
        maxConsecutiveCourses: 'Au moins 1.',
        dueHours: 'Au moins 0.',
      },
    });
  });

  it('refuse un nombre décimal là où un entier est attendu', () => {
    const result = parseTeacherCategoryForm(form({ dailyMaxHours: 6.5 }));
    expect(result).toEqual({
      ok: false,
      errors: { dailyMaxHours: 'Un nombre entier est attendu.' },
    });
  });

  it('refuse un maximum par jour plus grand que celui de la semaine', () => {
    const result = parseTeacherCategoryForm(form({ weeklyMaxHours: 6, dailyMaxHours: 8 }));
    expect(result).toEqual({
      ok: false,
      errors: { dailyMaxHours: 'Le maximum par jour ne peut pas dépasser celui de la semaine.' },
    });
  });
});
