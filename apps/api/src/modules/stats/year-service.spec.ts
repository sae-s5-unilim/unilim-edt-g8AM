import { describe, expect, it } from 'vitest';
import { buildYearService, type ServiceEntry, type ServiceTeacher } from './year-service';

const weeks = [
  { id: 11, number: 1, name: 'S1' },
  { id: 12, number: 2, name: 'S2' },
];

const ENSEIGNANT = { id: 1, name: 'Enseignant', dueHours: 396 };
const ENSEIGNANT_CHERCHEUR = { id: 2, name: 'Enseignant-chercheur', dueHours: 184 };
const VACATAIRE = { id: 3, name: 'Vacataire', dueHours: null };

const teacher = (
  id: number,
  lastName: string,
  category: ServiceTeacher['category'],
  planned: ServiceTeacher['planned'] = [],
): ServiceTeacher => ({
  id,
  acronym: lastName.slice(0, 2),
  firstName: 'Test',
  lastName,
  category,
  adjustments: [],
  planned,
});

const adjustment = (hours: number, deletedAt: string | null = null) => ({
  id: hours,
  teacherId: 1,
  hours,
  comment: 'raison',
  author: 'Malik Moussaoui',
  createdAt: '2024-09-02T08:00:00.000Z',
  deletedAt,
  deletedBy: deletedAt === null ? null : 'Malik Moussaoui',
  deletionComment: deletedAt === null ? null : 'erreur de saisie',
});

const entry = (over: Partial<ServiceEntry>): ServiceEntry => ({
  weekId: 11,
  teachingId: 1,
  title: 'R1.01 Initiation au développement',
  apogeeCode: 'TIN101',
  promotion: 'BUT1',
  courseType: 'TD',
  durationMinutes: 120,
  teacherIds: [1],
  ...over,
});

describe('buildYearService', () => {
  it('compte les heures par type et en équivalent TD (CM ×1,5, TD ×1, TP ×2/3)', () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachers: [teacher(1, 'Lenoir', ENSEIGNANT)],
      entries: [
        entry({ courseType: 'CM', durationMinutes: 120 }),
        entry({ courseType: 'TD', durationMinutes: 90 }),
        entry({ courseType: 'TP', durationMinutes: 180 }),
      ],
    });
    const [lenoir] = result.teachers;
    expect(lenoir?.hours).toEqual({ CM: 2, TD: 1.5, TP: 3, SAE: 0, total: 6.5, equivalentTd: 6.5 });
    expect(lenoir?.dueHours).toBe(396);
    expect(lenoir?.extraHours).toBe(0);
  });

  it('détaille un enseignant à plusieurs ressources, par ressource et par semaine', () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachers: [teacher(1, 'Lenoir', ENSEIGNANT)],
      entries: [
        entry({ teachingId: 1, weekId: 11 }),
        entry({
          teachingId: 2,
          title: 'R3.01',
          promotion: 'BUT2',
          weekId: 11,
          durationMinutes: 60,
        }),
        entry({ teachingId: 2, title: 'R3.01', promotion: 'BUT2', weekId: 12 }),
      ],
    });
    const lenoir = result.teachers[0]!;
    expect(lenoir.teachings.map((t) => [t.teachingId, t.hours.equivalentTd, t.promotions])).toEqual(
      [
        [2, 3, ['BUT2']],
        [1, 2, ['BUT1']],
      ],
    );
    expect(
      lenoir.weeks.map((w) => [w.weekNumber, w.hours.equivalentTd, w.teachings.length]),
    ).toEqual([
      [1, 3, 2],
      [2, 2, 1],
    ]);
  });

  it('compte un cours partagé pour chaque enseignant et nomme les autres', () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachers: [teacher(1, 'Lenoir', ENSEIGNANT), teacher(2, 'Dumont', ENSEIGNANT_CHERCHEUR)],
      entries: [entry({ teacherIds: [1, 2] })],
    });
    const byId = new Map(result.teachers.map((t) => [t.teacherId, t]));
    expect(byId.get(1)?.hours.total).toBe(2);
    expect(byId.get(2)?.hours.total).toBe(2);
    expect(byId.get(1)?.teachings[0]?.otherTeachers.map((t) => t.lastName)).toEqual(['Dumont']);
    expect(result.teachers.map((t) => t.lastName)).toEqual(['Dumont', 'Lenoir']);
  });

  it('calcule les heures complémentaires au-delà du service dû', () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachers: [teacher(1, 'Dumont', ENSEIGNANT_CHERCHEUR)],
      // 130 h de CM = 195 h équivalent TD, pour 184 h dues.
      entries: [entry({ courseType: 'CM', durationMinutes: 130 * 60 })],
    });
    expect(result.teachers[0]?.serviceEquivalentTd).toBe(195);
    expect(result.teachers[0]?.extraHours).toBe(11);
  });

  it('ajoute les ajustements non supprimés aux heures dues de la catégorie', () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachers: [
        {
          ...teacher(1, 'Dumont', ENSEIGNANT_CHERCHEUR),
          adjustments: [
            adjustment(-32),
            adjustment(8),
            adjustment(-50, '2024-10-01T08:00:00.000Z'),
          ],
        },
      ],
      // 120 h de CM = 180 h équivalent TD, pour 184 - 32 + 8 = 160 h dues.
      entries: [entry({ courseType: 'CM', durationMinutes: 120 * 60 })],
    });
    expect(result.teachers[0]?.dueHours).toBe(160);
    expect(result.teachers[0]?.extraHours).toBe(20);
    expect(result.teachers[0]?.adjustments).toHaveLength(3);
  });

  it('donne des heures dues à qui n’en a pas par sa catégorie, s’il a des ajustements', () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachers: [{ ...teacher(1, 'Orsay', VACATAIRE), adjustments: [adjustment(12)] }],
      entries: [],
    });
    expect(result.teachers[0]?.dueHours).toBe(12);
  });

  it("n'a pas de service dû pour un vacataire ni sans catégorie", () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachers: [teacher(1, 'Orsay', VACATAIRE), teacher(2, 'Vidal', null)],
      entries: [],
    });
    expect(result.teachers.map((t) => [t.dueHours, t.extraHours])).toEqual([
      [null, null],
      [null, null],
    ]);
  });

  it('garde une ressource rattachée sans cours placé, à 0 h, avec ses heures prévues', () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachers: [
        teacher(1, 'Lenoir', ENSEIGNANT, [
          { teachingId: 5, title: 'R1.05', apogeeCode: 'TIN105', courseType: 'TD', hours: 12 },
        ]),
      ],
      entries: [],
    });
    const teachings = result.teachers[0]?.teachings ?? [];
    expect(teachings.map((t) => [t.teachingId, t.title, t.hours.total, t.planned])).toEqual([
      [5, 'R1.05', 0, [{ courseType: 'TD', hours: 12 }]],
    ]);
  });

  it("filtré sur une ressource, ne garde qu'elle mais calcule l'avancement sur tout le service", () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      teachingId: 2,
      teachers: [teacher(1, 'Lenoir', ENSEIGNANT), teacher(2, 'Dumont', ENSEIGNANT_CHERCHEUR)],
      entries: [
        entry({ teachingId: 1, teacherIds: [1, 2] }),
        entry({ teachingId: 2, teacherIds: [1], durationMinutes: 60 }),
      ],
    });
    expect(result.teachers.map((t) => t.teacherId)).toEqual([1]);
    expect(result.teachers[0]?.hours.total).toBe(1);
    expect(result.teachers[0]?.serviceEquivalentTd).toBe(3);
    expect(result.teachers[0]?.teachings.map((t) => t.teachingId)).toEqual([2]);
  });

  it("rend toutes les semaines de l'année dans l'ordre", () => {
    const result = buildYearService({
      yearId: 1,
      weeks: [...weeks].reverse(),
      teachers: [],
      entries: [],
    });
    expect(result.weeks.map((w) => w.weekNumber)).toEqual([1, 2]);
    expect(result.teachers).toEqual([]);
  });

  it("ne rend que l'enseignant demandé, avec ses co-enseignants nommés", () => {
    const result = buildYearService({
      yearId: 1,
      weeks,
      onlyTeacherId: 2,
      teachers: [teacher(1, 'Lenoir', ENSEIGNANT), teacher(2, 'Dumont', ENSEIGNANT_CHERCHEUR)],
      entries: [entry({ teacherIds: [1, 2] })],
    });
    expect(result.scope).toBe('self');
    expect(result.teachers.map((t) => t.teacherId)).toEqual([2]);
    expect(result.teachers[0]?.teachings[0]?.otherTeachers.map((t) => t.lastName)).toEqual([
      'Lenoir',
    ]);
  });
});
