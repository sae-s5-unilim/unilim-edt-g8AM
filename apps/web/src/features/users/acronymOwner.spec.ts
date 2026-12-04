import { describe, expect, it } from 'vitest';
import { findAcronymOwner } from './acronymOwner';

const users = [
  { id: 1, acronym: 'LB' },
  { id: 2, acronym: 'TH' },
];

describe('findAcronymOwner', () => {
  it('trouve qui a déjà l’acronyme, sans tenir compte de la casse ni des espaces', () => {
    expect(findAcronymOwner(users, ' lb ')?.id).toBe(1);
  });

  it('ne signale pas l’acronyme de l’utilisateur modifié', () => {
    expect(findAcronymOwner(users, 'LB', 1)).toBeNull();
    expect(findAcronymOwner(users, 'TH', 1)?.id).toBe(2);
  });

  it('ne signale rien pour un acronyme libre ou vide', () => {
    expect(findAcronymOwner(users, 'ZZ')).toBeNull();
    expect(findAcronymOwner(users, '')).toBeNull();
  });
});
