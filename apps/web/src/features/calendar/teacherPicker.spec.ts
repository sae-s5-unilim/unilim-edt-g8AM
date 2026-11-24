import { describe, expect, it } from 'vitest';
import { filterTeacherOptions, pushRecentTeachers } from './teacherPicker';

const options = [
  { id: 1, name: 'Anne Berjon', code: 'AB' },
  { id: 2, name: 'Albert Théron', code: 'AT' },
  { id: 3, name: 'Amaury Laurent', code: null },
];

describe('filterTeacherOptions', () => {
  it('garde tout sans saisie', () => {
    expect(filterTeacherOptions(options, '  ')).toHaveLength(3);
  });

  it('cherche sans accents ni majuscules, mots dans le désordre', () => {
    expect(filterTeacherOptions(options, 'THERON').map((o) => o.id)).toEqual([2]);
    expect(filterTeacherOptions(options, 'berjon anne').map((o) => o.id)).toEqual([1]);
  });

  it('trouve un enseignant par ses initiales', () => {
    expect(filterTeacherOptions(options, 'at').map((o) => o.id)).toEqual([2]);
  });
});

describe('pushRecentTeachers', () => {
  it('met les derniers choisis devant, sans doublon', () => {
    expect(pushRecentTeachers([5, 2, 9], [2])).toEqual([2, 5, 9]);
  });

  it('garde au plus trois enseignants', () => {
    expect(pushRecentTeachers([5, 6, 7], [1, 2])).toEqual([1, 2, 5]);
  });

  it('ignore un doublon dans le choix', () => {
    expect(pushRecentTeachers([], [4, 4])).toEqual([4]);
  });
});
