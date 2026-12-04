import { describe, expect, it } from 'vitest';
import { findAbsentTeacherEntries, type PlacedCourse, type TeacherRule } from './absent-teachers';

const time = (value: string) => new Date(`1970-01-01T${value}:00Z`);

const course = (changes: Partial<PlacedCourse> = {}): PlacedCourse => ({
  id: 1,
  title: 'Réseaux',
  courseType: 'TD',
  audience: 'G1',
  weekday: 'MONDAY',
  startTime: time('14:00'),
  durationMinutes: 90,
  isEvaluation: false,
  isExtraTimeIncluded: false,
  extraTimeMinutes: null,
  teachers: [{ id: 7, name: 'Nora Martin' }],
  ...changes,
});

const rule = (changes: Partial<TeacherRule> = {}): TeacherRule => ({
  teacherId: 7,
  weekday: 'MONDAY',
  nature: 'STRICT',
  kind: 'UNAVAILABLE',
  startTime: time('08:00'),
  endTime: time('19:30'),
  recurrent: true,
  weekId: null,
  ...changes,
});

describe('findAbsentTeacherEntries', () => {
  it('signale un cours posé pendant l’absence de son enseignant', () => {
    expect(findAbsentTeacherEntries([course()], [rule()])).toEqual([
      {
        id: 1,
        title: 'Réseaux',
        courseType: 'TD',
        audience: 'G1',
        weekday: 'MONDAY',
        startTime: '14:00',
        teachers: ['Nora Martin'],
      },
    ]);
  });

  it('ne nomme que l’enseignant absent', () => {
    const shared = course({
      teachers: [
        { id: 7, name: 'Nora Martin' },
        { id: 8, name: 'Ida Brun' },
      ],
    });
    expect(findAbsentTeacherEntries([shared], [rule()])[0]?.teachers).toEqual(['Nora Martin']);
  });

  it.each([
    ['un autre jour', rule({ weekday: 'TUESDAY' })],
    ['un autre enseignant', rule({ teacherId: 8 })],
    ['une plage seulement souhaitée', rule({ nature: 'FLEXIBLE' })],
    ['une absence qui finit au début du cours', rule({ endTime: time('14:00') })],
    ['une absence qui commence à la fin du cours', rule({ startTime: time('15:30') })],
  ])('ne signale rien pour %s', (_, other) => {
    expect(findAbsentTeacherEntries([course()], [other])).toEqual([]);
  });

  it('compte le tiers temps d’une évaluation', () => {
    const late = rule({ startTime: time('15:30') });
    expect(findAbsentTeacherEntries([course({ isEvaluation: true })], [late])).toHaveLength(1);
  });

  it('laisse une disponibilité exceptionnelle lever l’absence habituelle', () => {
    const exception = rule({ kind: 'AVAILABLE', recurrent: false, weekId: 3 });
    expect(findAbsentTeacherEntries([course()], [rule(), exception])).toEqual([]);
  });
});
