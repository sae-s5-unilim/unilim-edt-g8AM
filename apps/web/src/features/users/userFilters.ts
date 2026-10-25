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

const normalize = (text: string): string => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Filtres de la page Utilisateurs (maquette, #404) : ils ne changent que l'affichage. */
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
