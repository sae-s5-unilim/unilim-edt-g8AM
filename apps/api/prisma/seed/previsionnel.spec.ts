import { describe, expect, it } from 'vitest';
import {
  audienceOf,
  codeOfTeaching,
  convert,
  diagnose,
  isPlaceholderTeacher,
  KNOWN_TITLES,
  makeAcronym,
  matchTeaching,
  parseCsv,
  splitMinutes,
  type Input,
  type PromotionRef,
  type TeachingRef,
} from './previsionnel';

const promotions: PromotionRef[] = [
  {
    name: 'BUT1',
    groups: [
      { name: 'G1', subgroups: [{ name: 'G1A' }, { name: 'G1B' }] },
      { name: 'G2', subgroups: [{ name: 'G2A' }] },
    ],
  },
  { name: 'BUT2', groups: [{ name: 'G4', subgroups: [{ name: 'G4A' }, { name: 'G4B' }] }] },
];

const HEADER = 'nom;prenom;Categorie;annee;semaine;matiere;hcours;hTD;hTP;groupe';
const csv = (...lines: string[]) => `\uFEFF${[HEADER, ...lines].join('\r\n')}\r\n`;

const teaching = (title: string, apogeeCode: string, period: number | null = 1): TeachingRef => ({
  year: '2024-2025-S',
  period,
  apogeeCode,
  title,
  cm: [10, null],
  td: [20, null],
  tp: [30, null],
});

describe('parseCsv', () => {
  it('lit le BOM, les fins de ligne Windows et les virgules décimales', () => {
    const [row] = parseCsv(csv('Abed;Walid;Vacataire;1;8;R1.01;1,5;0;0;0'));
    expect(row).toMatchObject({ nom: 'Abed', annee: 1, semaine: 8, matiere: 'R1.01', groupe: '0' });
    expect(row!.heures).toEqual({ CM: 1.5, TD: 0, TP: 0 });
  });

  it('refuse un en-tête inattendu', () => {
    expect(() => parseCsv('a;b;c\r\n1;2;3')).toThrow(/En-tête inattendu/);
  });

  it("refuse une ligne qui n'a pas exactement une colonne d'heures", () => {
    expect(() => parseCsv(csv('A;B;Vacataire;1;1;R1.01;1;1;0;0'))).toThrow(/une seule colonne/);
    expect(() => parseCsv(csv('A;B;Vacataire;1;1;R1.01;0;0;0;0'))).toThrow(/une seule colonne/);
  });

  it('refuse une ligne tronquée', () => {
    expect(() => parseCsv(csv('A;B;Vacataire;1;1;R1.01;1;0;0'))).toThrow(/colonnes/);
  });
});

describe('isPlaceholderTeacher', () => {
  it('reconnaît les publics et les jokers, pas les personnes', () => {
    expect(isPlaceholderTeacher({ nom: 'G1A', prenom: 'G1A' })).toBe(true);
    expect(isPlaceholderTeacher({ nom: 'X', prenom: 'x' })).toBe(true);
    expect(isPlaceholderTeacher({ nom: 'Mérillou', prenom: 'Nicolas' })).toBe(false);
  });
});

describe('audienceOf', () => {
  it('traduit les codes de groupe', () => {
    expect(audienceOf(1, '0', promotions)).toBe('BUT1');
    expect(audienceOf(1, '11', promotions)).toBe('BUT1/G1');
    expect(audienceOf(1, '112', promotions)).toBe('BUT1/G1/G1B');
  });

  it("applique les rangs à l'ordre des groupes de la promotion", () => {
    expect(audienceOf(2, '21', promotions)).toBe('BUT2/G4');
    expect(audienceOf(2, '212', promotions)).toBe('BUT2/G4/G4B');
  });

  it('refuse un groupe incohérent ou inexistant', () => {
    expect(() => audienceOf(1, '21', promotions)).toThrow(/incohérent/);
    expect(() => audienceOf(1, '13', promotions)).toThrow(/n'a pas ce groupe/);
    expect(() => audienceOf(1, '123', promotions)).toThrow(/n'a pas ce sous-groupe/);
    expect(() => audienceOf(3, '0', promotions)).toThrow(/introuvable/);
  });
});

describe('splitMinutes', () => {
  it('garde en un créneau ce qui tient dans une séance', () => {
    expect(splitMinutes(2, 'TD')).toEqual([120]);
    expect(splitMinutes(1.5, 'CM')).toEqual([90]);
    expect(splitMinutes(0.5, 'TP')).toEqual([30]);
  });

  it('découpe en séances de 1 h 30 (CM) ou 2 h (TD, TP)', () => {
    expect(splitMinutes(3, 'CM')).toEqual([90, 90]);
    expect(splitMinutes(4, 'TD')).toEqual([120, 120]);
    expect(splitMinutes(6, 'TP')).toEqual([120, 120, 120]);
  });

  it("ajoute un reste de moins d'une heure à la dernière séance", () => {
    expect(splitMinutes(2, 'CM')).toEqual([120]);
    expect(splitMinutes(2.5, 'TD')).toEqual([150]);
    expect(splitMinutes(4.5, 'TP')).toEqual([120, 150]);
  });

  it("garde un reste d'une heure ou plus comme séance", () => {
    expect(splitMinutes(5, 'TD')).toEqual([120, 120, 60]);
    expect(splitMinutes(5.5, 'TP')).toEqual([120, 120, 90]);
  });

  it('conserve toujours le total, en multiples de 30 minutes', () => {
    for (const type of ['CM', 'TD', 'TP'] as const) {
      for (let half = 1; half <= 80; half++) {
        const parts = splitMinutes(half / 2, type);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(half * 30);
        expect(parts.every((part) => part % 30 === 0 && part >= 30)).toBe(true);
      }
    }
  });

  it("refuse une durée qui n'est pas un multiple de 30 minutes", () => {
    expect(() => splitMinutes(0.75, 'TD')).toThrow(/multiple de 30/);
    expect(() => splitMinutes(0, 'TD')).toThrow(/multiple de 30/);
  });
});

describe('makeAcronym', () => {
  it("prend l'initiale du prénom puis celle du nom", () => {
    expect(makeAcronym('Mérillou', 'Nicolas', new Set())).toBe('NM');
    expect(makeAcronym('Hügel', 'Thomas', new Set())).toBe('TH');
  });

  it('ajoute des lettres en cas de doublon, sans jamais réutiliser un trigramme', () => {
    const taken = new Set<string>();
    const acronyms = [
      makeAcronym('Mérillou', 'Nicolas', taken),
      makeAcronym('Mérillou', 'Nicolas', taken),
      makeAcronym('Mérillou', 'Nicolas', taken),
    ];
    expect(acronyms).toEqual(['NM', 'NME', 'NMR']);
    expect(new Set(acronyms).size).toBe(3);
    expect(acronyms.every((a) => a.length <= 3)).toBe(true);
  });

  it('respecte les trigrammes déjà pris', () => {
    expect(makeAcronym('Mérillou', 'Nicolas', new Set(['NM']))).toBe('NME');
  });
});

describe('rattachement au référentiel des enseignements', () => {
  const reference = [
    teaching('R1.08 Introduction à la gestion', 'TIN01A8R'),
    teaching('R5.08 | Qualité de développement', 'TIN05A8R', 5),
    teaching('SAÉ 1.01 Implémentation', 'TIN01A1S'),
    teaching('SAE 3.01A Développement', 'TIN03A1S', 3),
    teaching('Portfolio', 'TIN05APF', 5),
  ];
  const byCode = new Map(reference.map((t) => [codeOfTeaching(t), t]));

  it('déduit le code court du titre', () => {
    expect([...byCode.keys()]).toEqual(['R1.08', 'R5.08', 'S1.01', 'S3.01A', 'P5A.01']);
  });

  it('rattache par code exact', () => {
    expect(matchTeaching('R1.08', byCode).kind).toBe('exact');
    expect(matchTeaching('S3.01A', byCode).kind).toBe('exact');
  });

  it('rattache sans la lettre de parcours', () => {
    const match = matchTeaching('R5A.08', byCode);
    expect(match.kind).toBe('parcours');
    expect('base' in match && match.base.apogeeCode).toBe('TIN05A8R');
  });

  it('reconnaît une variante A ou B', () => {
    const match = matchTeaching('R1.08B', byCode);
    expect(match).toMatchObject({ kind: 'variante', letter: 'B' });
  });

  it('signale un code que le référentiel ne connaît pas', () => {
    expect(matchTeaching('EE1A', byCode).kind).toBe('nouveau');
    expect(matchTeaching('R9.99', byCode).kind).toBe('nouveau');
  });
});

describe('convert', () => {
  const base = (rows: string[]): Input => ({
    rows: parseCsv(csv(...rows)),
    year: '2024-2025-S',
    weekCount: 4,
    promotions,
    users: [
      {
        username: 'admin',
        email: 'admin@example.com',
        firstName: 'Admin',
        lastName: 'System',
        acronym: 'AS',
        role: 'ADMIN',
      },
      {
        username: 'nm',
        email: 'nm@example.com',
        firstName: 'Nicolas',
        lastName: 'Mérillou',
        acronym: 'NM',
        role: 'VIEWER',
      },
    ],
    teachings: [teaching('R1.01 Initiation', 'TIN01A1R')],
    teachingRooms: { TIN01A1R: { TD: ['R50'] } },
    serviceAccounts: ['admin'],
  });

  const rows = [
    'Merillou;Nicolas;Superieur;1;1;R1.01;3;0;0;0',
    'Abed;Walid;Vacataire;1;2;R1.01;0;0;4;112',
    'G1;G1;Vacataire;1;2;R1.01;0;2;0;11',
    'Abed;Walid;Vacataire;1;3;EE1A;0;2;0;11',
  ];

  it('reconnaît un enseignant connu malgré les accents et garde son trigramme', () => {
    const { users, teachers } = convert(base(rows));
    expect(users.filter((u) => u.acronym === 'NM')).toHaveLength(1);
    expect(users.find((u) => u.acronym === 'NM')?.lastName).toBe('Mérillou');
    expect(teachers['2024-2025-S']).toContainEqual({ acronym: 'NM', status: 'RESEARCHER' });
  });

  it('crée les autres comptes et traduit la catégorie en statut', () => {
    const { users, teachers } = convert(base(rows));
    const abed = users.find((u) => u.lastName === 'Abed');
    expect(abed).toMatchObject({ username: 'wa', email: 'wa@example.com', role: 'VIEWER' });
    expect(teachers['2024-2025-S']).toContainEqual({ acronym: 'WA', status: 'CONTRACTOR' });
    expect(users[0]?.username).toBe('admin');
  });

  it("ne fait pas un compte d'un public : le cours n'a pas d'enseignant", () => {
    const { users, slots } = convert(base(rows));
    expect(users.some((u) => u.lastName === 'G1')).toBe(false);
    expect(
      slots.slots.find(([, , audience, type]) => audience === 'BUT1/G1' && type === 'TD'),
    ).toEqual([2, 'TIN01A1R', 'BUT1/G1', 'TD', 120, []]);
  });

  it('produit un créneau par séance, avec le bon public et le bon enseignant', () => {
    const { slots } = convert(base(rows));
    expect(slots.slots.filter(([, , audience]) => audience === 'BUT1')).toEqual([
      [1, 'TIN01A1R', 'BUT1', 'CM', 90, ['NM']],
      [1, 'TIN01A1R', 'BUT1', 'CM', 90, ['NM']],
    ]);
    expect(slots.slots.filter(([, , audience]) => audience === 'BUT1/G1/G1B')).toEqual([
      [2, 'TIN01A1R', 'BUT1/G1/G1B', 'TP', 120, ['WA']],
      [2, 'TIN01A1R', 'BUT1/G1/G1B', 'TP', 120, ['WA']],
    ]);
  });

  it('conserve exactement les heures du CSV', () => {
    const { slots } = convert(base(rows));
    const hours = (type: string) =>
      slots.slots.filter((s) => s[3] === type).reduce((total, s) => total + s[4] / 60, 0);
    expect(hours('CM')).toBe(3);
    expect(hours('TD')).toBe(4);
    expect(hours('TP')).toBe(4);
  });

  it("reprend les salles possibles du référentiel et crée l'enseignement inconnu", () => {
    const { teachings, teachingRooms } = convert(base(rows));
    expect(teachingRooms).toEqual({ TIN01A1R: { TD: ['R50'] } });
    expect(teachings.map((t) => t.apogeeCode).sort()).toEqual(['EE1A', 'TIN01A1R']);
    expect(teachings.find((t) => t.apogeeCode === 'EE1A')).toMatchObject({
      title: 'Questionnaire de fin de semestre (BUT1)',
      period: null,
      td: [2, null],
    });
  });

  it('donne leur titre aux questionnaires de fin de semestre, et le code aux autres inconnus', () => {
    expect(KNOWN_TITLES).toEqual({
      EE1A: 'Questionnaire de fin de semestre (BUT1)',
      EE2A: 'Questionnaire de fin de semestre (BUT2)',
      EE3A: 'Questionnaire de fin de semestre (BUT3)',
    });
    const { teachings } = convert(base([...rows, 'Abed;Walid;Vacataire;1;4;S4.St;0;2;0;11']));
    expect(teachings.find((t) => t.apogeeCode === 'S4.St')?.title).toBe('S4.St');
  });

  it("n'étend l'année qu'au nombre de semaines demandé", () => {
    const { years } = convert(base(rows));
    expect(years).toHaveLength(1);
    expect(years[0]).toMatchObject({ key: '2024-2025-S', name: '2024-2025' });
    expect((years[0] as { weeks: unknown[] }).weeks).toHaveLength(4);
  });

  it('refuse une catégorie inconnue', () => {
    expect(() => convert(base(['A;B;Stagiaire;1;1;R1.01;1;0;0;0']))).toThrow(/Catégorie inconnue/);
  });
});

describe('diagnose', () => {
  const statuses = new Map([['WA', 'CONTRACTOR' as const]]);

  it("signale les semaines qu'aucun emploi du temps ne peut satisfaire", () => {
    const slots: Parameters<typeof diagnose>[0] = Array.from({ length: 26 }, () => [
      1,
      'X',
      'BUT1/G1/G1A',
      'TD',
      120,
      [],
    ]);
    // 52 h pour un seul sous-groupe : au-dessus des 50 h d'une semaine sans samedi.
    expect(diagnose(slots, promotions, statuses)[0]).toMatch(/: 1 /);
  });

  it('compte la charge d’un groupe pour chacun de ses sous-groupes', () => {
    const slots: Parameters<typeof diagnose>[0] = Array.from({ length: 26 }, () => [
      1,
      'X',
      'BUT1/G1',
      'TD',
      120,
      [],
    ]);
    expect(diagnose(slots, promotions, statuses)[0]).toMatch(/: 2 /);
  });

  it('signale un enseignant au-dessus du plafond de son statut', () => {
    const slots: Parameters<typeof diagnose>[0] = Array.from({ length: 11 }, () => [
      1,
      'X',
      'BUT1/G1/G1A',
      'TD',
      120,
      ['WA'],
    ]);
    // 22 h pour un vacataire, plafonné à 20 h.
    expect(diagnose(slots, promotions, statuses)[1]).toMatch(/: 1 /);
  });
});
