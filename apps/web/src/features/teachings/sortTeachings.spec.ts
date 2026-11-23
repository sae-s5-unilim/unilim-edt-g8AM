import { describe, expect, it } from 'vitest';
import { compareTeachingTitles, sortTeachings } from './sortTeachings';

describe('sortTeachings', () => {
  const sorted = (list: string[]) =>
    sortTeachings(list.map((name) => ({ name }))).map((t) => t.name);

  it('compare les nombres comme des nombres', () => {
    expect(sorted(['R1.10 Anglais', 'R2.01 Web', 'R1.2 Maths', 'R1.08 Gestion'])).toEqual([
      'R1.2 Maths',
      'R1.08 Gestion',
      'R1.10 Anglais',
      'R2.01 Web',
    ]);
  });

  it('ignore la casse et les accents', () => {
    expect(sorted(['SAÉ 1.02 Tests', 'sae 1.01 Besoin'])).toEqual([
      'sae 1.01 Besoin',
      'SAÉ 1.02 Tests',
    ]);
  });

  it('ne modifie pas la liste reçue', () => {
    const list = [{ name: 'R2' }, { name: 'R1' }];
    sortTeachings(list);
    expect(list.map((t) => t.name)).toEqual(['R2', 'R1']);
  });

  it('compare deux intitulés de la même façon', () => {
    expect(compareTeachingTitles('R1.10 Anglais', 'R1.2 Maths')).toBeGreaterThan(0);
  });
});
