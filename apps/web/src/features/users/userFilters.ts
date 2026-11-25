/** Ce que les filtres de la page Utilisateurs lisent d'une ligne (format de UsersManagementPage). */
export interface UserRow {
  username: string;
  acronym: string;
  firstname: string;
  lastname: string;
  email: string;
  role_id: string;
  has_password: boolean;
}

export interface UserFilters {
  /** Texte cherché dans l'identifiant, l'acronyme, le nom et l'e-mail ; casse et accents ignorés. */
  query: string;
  /** Rôle (`ADMIN`, `SUPERVISOR`, `VIEWER`), vide pour tous. */
  role: string;
  /** Seulement les comptes qui n'ont pas encore choisi leur mot de passe. */
  withoutPassword: boolean;
}

const normalize = (text: string): string =>
  text.normalize('NFD').replaceAll(/[̀-ͯ]/g, '').toLowerCase();

/** Filtres de la page Utilisateurs (maquette) : ils ne changent que l'affichage. */
export function filterUsers<T extends UserRow>(users: T[], filters: UserFilters): T[] {
  const query = normalize(filters.query.trim());
  return users.filter(
    (user) =>
      (filters.role === '' || user.role_id === filters.role) &&
      (!filters.withoutPassword || !user.has_password) &&
      (query === '' ||
        normalize(
          `${user.username} ${user.acronym} ${user.firstname} ${user.lastname} ${user.email}`,
        ).includes(query)),
  );
}

/** Colonne de la table des utilisateurs sur laquelle on peut trier. */
export type UserSortKey = 'username' | 'acronym' | 'name' | 'email';

export type SortDirection = 'asc' | 'desc';

/** Texte comparé pour une colonne ; « name » = nom de famille puis prénom. */
const sortText = (user: UserRow, key: UserSortKey): string =>
  key === 'name' ? `${user.lastname}\u0000${user.firstname}` : user[key];

/**
 * Trie les utilisateurs sur une colonne, casse et accents ignorés.
 * Renvoie un nouveau tableau : l'entrée n'est pas modifiée (le tri ne change que l'affichage).
 */
export function sortUsers<T extends UserRow>(
  users: T[],
  key: UserSortKey,
  direction: SortDirection,
): T[] {
  const sign = direction === 'asc' ? 1 : -1;
  return [...users].sort((a, b) => {
    const left = normalize(sortText(a, key));
    const right = normalize(sortText(b, key));
    return left < right ? -sign : left > right ? sign : 0;
  });
}
