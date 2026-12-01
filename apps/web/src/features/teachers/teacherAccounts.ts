import type { SelectOption } from '@/types/models/utils';
import type { User } from '@/types/models/teachers';

/** Libellé d'un compte dans les listes : « Prénom Nom (ACRONYME) », comme la liste des enseignants. */
export const accountLabel = (user: Pick<User, 'firstname' | 'lastname' | 'acronym'>): string =>
  `${user.firstname} ${user.lastname} (${user.acronym})`;

/**
 * Comptes que l'on peut rattacher à un enseignant de l'année : ceux qui ne sont pas déjà enseignants
 * de cette année (un compte ne l'est qu'une fois). `keptUserId` garde le compte de l'enseignant en
 * cours de modification. L'ordre reçu (celui de l'API, par nom de famille) est conservé.
 */
export function availableAccounts<T extends Pick<User, 'id'>>(
  users: ReadonlyArray<T>,
  teacherUserIds: ReadonlyArray<number>,
  keptUserId: number | null = null,
): T[] {
  const taken = new Set(teacherUserIds);
  return users.filter((user) => user.id === keptUserId || !taken.has(user.id));
}

export const accountOptions = (
  users: ReadonlyArray<Pick<User, 'id' | 'firstname' | 'lastname' | 'acronym'>>,
): SelectOption[] => users.map((user) => ({ label: accountLabel(user), value: user.id }));

/** Phrase sous la liste de la fenêtre d'ajout : combien de comptes restent à ajouter pour l'année. */
export function availableAccountsHint(count: number, yearName: string | null): string {
  const year = yearName ? `de ${yearName}` : 'de cette année';
  if (count === 0) {
    return `Tous les comptes sont déjà enseignants ${year}. Pour ajouter quelqu'un d'autre, créez d'abord son compte dans Configurations › Utilisateurs.`;
  }
  return count === 1
    ? `1 compte n'est pas encore enseignant ${year}.`
    : `${count} comptes ne sont pas encore enseignants ${year}.`;
}
