import { describe, expect, it } from 'vitest';
import { filterUsers, type UserRow } from './userFilters';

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
