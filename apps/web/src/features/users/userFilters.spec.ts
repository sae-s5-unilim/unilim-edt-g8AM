import { describe, expect, it } from 'vitest';
import { filterUsers, sortUsers, type UserRow } from './userFilters';

const user = (over: Partial<UserRow>): UserRow => ({
  username: 'jlenoir',
  acronym: 'JL',
  firstname: 'Judith',
  lastname: 'Lenoir',
  email: 'jlenoir@exemple.fr',
  role_id: 'VIEWER',
  has_password: true,
  ...over,
});

const users = [
  user({}),
  user({
    username: 'admin',
    acronym: 'ADM',
    firstname: 'Élodie',
    lastname: 'Admin',
    role_id: 'ADMIN',
  }),
  user({
    username: 'nouveau',
    acronym: 'NV',
    firstname: 'Noé',
    role_id: 'SUPERVISOR',
    has_password: false,
  }),
];
const none = { query: '', role: '', withoutPassword: false };

describe('filterUsers', () => {
  it('sans filtre, garde tout le monde', () => {
    expect(filterUsers(users, none)).toHaveLength(3);
  });

  it('cherche dans l’identifiant, l’acronyme, le nom et l’e-mail, sans tenir compte des accents', () => {
    expect(filterUsers(users, { ...none, query: 'elodie' }).map((u) => u.username)).toEqual([
      'admin',
    ]);
    expect(filterUsers(users, { ...none, query: 'NV' }).map((u) => u.username)).toEqual([
      'nouveau',
    ]);
  });

  it('filtre par rôle et par mot de passe manquant', () => {
    expect(filterUsers(users, { ...none, role: 'ADMIN' }).map((u) => u.username)).toEqual([
      'admin',
    ]);
    expect(filterUsers(users, { ...none, withoutPassword: true }).map((u) => u.username)).toEqual([
      'nouveau',
    ]);
  });
});

describe('sortUsers', () => {
  const people = [
    user({
      username: 'bob',
      acronym: 'BO',
      firstname: 'eric',
      lastname: 'Martin',
      email: 'c@x.fr',
    }),
    user({
      username: 'Alice',
      acronym: 'ZZ',
      firstname: 'Élodie',
      lastname: 'Martin',
      email: 'a@x.fr',
    }),
    user({ username: 'carl', acronym: 'AA', firstname: 'Carl', lastname: 'Zola', email: 'b@x.fr' }),
  ];

  it('trie par nom d’utilisateur, casse ignorée, dans les deux sens', () => {
    expect(sortUsers(people, 'username', 'asc').map((u) => u.username)).toEqual([
      'Alice',
      'bob',
      'carl',
    ]);
    expect(sortUsers(people, 'username', 'desc').map((u) => u.username)).toEqual([
      'carl',
      'bob',
      'Alice',
    ]);
  });

  it('trie par acronyme et par e-mail', () => {
    expect(sortUsers(people, 'acronym', 'asc').map((u) => u.acronym)).toEqual(['AA', 'BO', 'ZZ']);
    expect(sortUsers(people, 'email', 'desc').map((u) => u.email)).toEqual([
      'c@x.fr',
      'b@x.fr',
      'a@x.fr',
    ]);
  });

  it('trie par nom puis départage par le prénom, accents et casse ignorés', () => {
    expect(sortUsers(people, 'name', 'asc').map((u) => u.firstname)).toEqual([
      'Élodie',
      'eric',
      'Carl',
    ]);
    expect(sortUsers(people, 'name', 'desc').map((u) => u.firstname)).toEqual([
      'Carl',
      'eric',
      'Élodie',
    ]);
  });

  it('ne modifie pas le tableau d’entrée', () => {
    const before = people.map((u) => u.username);
    sortUsers(people, 'username', 'asc');
    expect(people.map((u) => u.username)).toEqual(before);
  });
});
