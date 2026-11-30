import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  buildTeacherLookup,
  buildTeachingLookup,
  buildWeekLookup,
  courseOf,
  extractTeachingCode,
  findTeacher,
  findTeaching,
  missingTeachings,
  parseHours,
  readCsvRows,
  temporaryApogeeCodes,
  type CsvRow,
} from './provisional-csv';

const row = (overrides: Partial<CsvRow> = {}): CsvRow => ({
  lastName: 'Dupont',
  firstName: 'Jean',
  year: '1',
  week: '1',
  subject: 'R1.01',
  cmHours: '0',
  tdHours: '0',
  tpHours: '0',
  group: '0',
  ...overrides,
});

describe('readCsvRows', () => {
  it('lit les colonnes au point-virgule, sans l’en-tête ni les lignes courtes ou vides', () => {
    const rows = readCsvRows(
      'nom;prenom;x;annee;semaine;matiere;cm;td;tp;groupe\r\n\r\n Dupont ; Jean ;;1;12;R1.01;1,5;0;0;0 \r\ncourte;ligne',
    );
    expect(rows).toEqual([
      {
        lastName: 'Dupont',
        firstName: 'Jean',
        year: '1',
        week: '12',
        subject: 'R1.01',
        cmHours: '1,5',
        tdHours: '0',
        tpHours: '0',
        group: '0',
      },
    ]);
  });

  it('prend la tabulation sans point-virgule dans l’en-tête', () => {
    expect(readCsvRows('a\tb\nA\tB\tx\t2\t3\tR2.01\t0\t1\t0\t21')[0]).toMatchObject({
      year: '2',
      week: '3',
      group: '21',
    });
  });

  it('garde les colonnes vides en tête d’une ligne tabulée', () => {
    expect(readCsvRows('a\tb\n\t\t\t2\t3\tR2.01\t0\t1\t0\t21\n')).toEqual([
      {
        lastName: '',
        firstName: '',
        year: '2',
        week: '3',
        subject: 'R2.01',
        cmHours: '0',
        tdHours: '1',
        tpHours: '0',
        group: '21',
      },
    ]);
  });

  it('refuse un fichier sans ligne après l’en-tête', () => {
    expect(() => readCsvRows('nom;prenom\n  \n')).toThrow(BadRequestException);
  });
});

describe('parseHours', () => {
  it.each([
    ['1,5', 1.5],
    ['2', 2],
    ['', 0],
    ['abc', 0],
    [undefined, 0],
  ])('lit « %s »', (value, expected) => {
    expect(parseHours(value)).toBe(expected);
  });
});

describe('extractTeachingCode', () => {
  it.each([
    ['R1.08 Programmation', 'R1.08'],
    ['r3.10b initiation', 'R3.10B'],
    ['SAÉ 1.01 Projet', 'S1.01'],
    ['SAE5A.01', 'S5A.01'],
    ['Mon portfolio', 'PORTFOLIO'],
    ['--- Autre chose', '---'],
    ['', ''],
    [null, ''],
  ])('« %s » → « %s »', (title, code) => {
    expect(extractTeachingCode(title)).toBe(code);
  });
});

describe('buildTeachingLookup et findTeaching', () => {
  const lookup = buildTeachingLookup([
    { id: 1, title: 'R1.08 Programmation' },
    { id: 2, title: 'SAÉ 1.01 Projet' },
    { id: 3, title: '' },
  ]);

  it('trouve une matière par code, sans point, ou avec une lettre de partie', () => {
    expect(findTeaching(lookup, 'R1.08').teachingId).toBe(1);
    expect(findTeaching(lookup, 'R108').teachingId).toBe(1);
    expect(findTeaching(lookup, 'R1.08B').teachingId).toBe(1);
    expect(findTeaching(lookup, 'SAE 1.01').teachingId).toBe(2);
    expect(lookup.get('R1.08 PROGRAMMATION')).toBe(1);
  });

  it('donne le code d’une matière inconnue', () => {
    expect(findTeaching(lookup, 'R9.99 Inconnue')).toEqual({
      code: 'R9.99',
      teachingId: undefined,
    });
  });
});

describe('buildWeekLookup', () => {
  it('indexe les semaines par numéro et par nom', () => {
    const lookup = buildWeekLookup([{ id: 7, number: 12, name: ' s12 ' }]);
    expect(lookup.get(12)).toBe(7);
    expect(lookup.get('S12')).toBe(7);
  });
});

describe('courseOf', () => {
  it('prend le CM, puis le TP, puis le TD, en minutes arrondies', () => {
    expect(courseOf(row({ cmHours: '1,5', tdHours: '2' }))).toEqual({
      courseType: 'CM',
      durationMinutes: 90,
    });
    expect(courseOf(row({ tdHours: '2', tpHours: '1' }))).toEqual({
      courseType: 'TP',
      durationMinutes: 60,
    });
    expect(courseOf(row({ tdHours: '0,33' }))).toEqual({ courseType: 'TD', durationMinutes: 20 });
    expect(courseOf(row())).toEqual({ courseType: 'TD', durationMinutes: 0 });
  });
});

describe('buildTeacherLookup et findTeacher', () => {
  it('trouve un enseignant par nom et prénom, sans tenir compte de la casse', () => {
    const lookup = buildTeacherLookup(
      [
        { id: 5, userId: 1 },
        { id: 6, userId: 99 },
      ],
      [
        { id: 1, firstName: ' Jean ', lastName: 'DUPONT' },
        { id: 2, firstName: null, lastName: null },
      ],
    );
    expect(findTeacher(lookup, row({ lastName: 'Dupont', firstName: 'JEAN' }))).toBe(5);
    expect(lookup.get('dupont')).toBe(5);
    expect(findTeacher(lookup, row({ lastName: 'Martin' }))).toBeUndefined();
  });
});

describe('missingTeachings', () => {
  it('cumule les heures des matières inconnues, par code', () => {
    const lookup = buildTeachingLookup([{ id: 1, title: 'R1.01' }]);
    const missing = missingTeachings(
      [
        row({ subject: 'R1.01', cmHours: '3' }),
        row({ subject: 'Portfolio S1', tdHours: '1,5' }),
        row({ subject: 'Mon Portfolio', tpHours: '2' }),
        row({ subject: 'R9.01', week: '' }),
      ],
      lookup,
    );
    expect([...missing.entries()]).toEqual([
      ['PORTFOLIO', { rawName: 'Portfolio S1', cm: 0, td: 1.5, tp: 2 }],
    ]);
  });
});

describe('temporaryApogeeCodes', () => {
  it('tronque à 10 caractères et numérote les doublons', () => {
    const next = temporaryApogeeCodes(['XXX_PORTFO']);
    expect(next('R1.01')).toBe('XXX_R1.01');
    expect(next('PORTFOLIO')).toBe('XXX_PORTF1');
    expect(next('PORTFOLIO2')).toBe('XXX_PORTF2');
    expect(next('R1.01')).toBe('XXX_R1.011');
  });
});
