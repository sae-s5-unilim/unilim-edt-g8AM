import { describe, expect, it } from 'vitest';
import {
  accountLabel,
  accountOptions,
  availableAccounts,
  availableAccountsHint,
} from './teacherAccounts';

const anne = { id: 3, firstname: 'Anne', lastname: 'Berjon', acronym: 'AB' };
const basic = { id: 47, firstname: 'Basic', lastname: 'Reader', acronym: 'BR' };
const admin = { id: 51, firstname: 'Admin', lastname: 'System', acronym: 'AS' };

describe('accountLabel', () => {
  it('écrit le prénom, le nom et l’acronyme', () => {
    expect(accountLabel(anne)).toBe('Anne Berjon (AB)');
  });
});

describe('availableAccounts', () => {
  it('retire les comptes déjà enseignants de l’année, dans l’ordre reçu', () => {
    expect(availableAccounts([anne, basic, admin], [3])).toEqual([basic, admin]);
  });

  it('garde le compte de l’enseignant en cours de modification', () => {
    expect(availableAccounts([anne, basic, admin], [3, 51], 3)).toEqual([anne, basic]);
  });

  it('renvoie une liste vide si tous les comptes sont pris', () => {
    expect(availableAccounts([anne, basic], [3, 47])).toEqual([]);
  });
});

describe('accountOptions', () => {
  it('donne une option par compte, avec son identifiant comme valeur', () => {
    expect(accountOptions([anne])).toEqual([{ label: 'Anne Berjon (AB)', value: 3 }]);
  });
});

describe('availableAccountsHint', () => {
  it('compte les comptes restants', () => {
    expect(availableAccountsHint(3, '2024-2025')).toBe(
      '3 comptes ne sont pas encore enseignants de 2024-2025.',
    );
    expect(availableAccountsHint(1, '2024-2025')).toBe(
      "1 compte n'est pas encore enseignant de 2024-2025.",
    );
  });

  it('explique où créer un compte quand il n’en reste aucun', () => {
    expect(availableAccountsHint(0, null)).toBe(
      "Tous les comptes sont déjà enseignants de cette année. Pour ajouter quelqu'un d'autre, créez d'abord son compte dans Configurations › Utilisateurs.",
    );
  });
});
