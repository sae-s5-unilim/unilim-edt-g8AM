import { describe, expect, it } from 'vitest';
import { filterTeachings } from './filterTeachings';

const teachings = [
  { name: 'R1.01 Initiation au développement', apogee_code: 'TIN01A1R' },
  { name: 'R1.02 Développement d’interfaces web', apogee_code: 'TIN01A2R' },
  { name: 'SAÉ 1.01 Implémentation d’un besoin client', apogee_code: 'TIN01A1S' },
];

const names = (query: string) => filterTeachings(teachings, query).map((t) => t.name);

describe('filterTeachings', () => {
  it('garde tout sans saisie, ou avec des espaces seuls', () => {
    expect(filterTeachings(teachings, '')).toHaveLength(3);
    expect(filterTeachings(teachings, '   ')).toHaveLength(3);
  });

  it('ignore la casse et les accents', () => {
    expect(names('DEVELOPPEMENT')).toEqual([
      'R1.01 Initiation au développement',
      'R1.02 Développement d’interfaces web',
    ]);
    expect(names('sae')).toEqual(['SAÉ 1.01 Implémentation d’un besoin client']);
  });

  it('exige tous les mots, dans n’importe quel ordre', () => {
    expect(names('dev r1.02')).toEqual(['R1.02 Développement d’interfaces web']);
    expect(names('r1.02 dev')).toEqual(['R1.02 Développement d’interfaces web']);
  });

  it('trouve par code court ou par code Apogée', () => {
    expect(names('R1.01')).toEqual(['R1.01 Initiation au développement']);
    expect(names('tin01a1s')).toEqual(['SAÉ 1.01 Implémentation d’un besoin client']);
  });

  it('renvoie une liste vide quand rien ne correspond', () => {
    expect(names('zzz')).toEqual([]);
  });
});
