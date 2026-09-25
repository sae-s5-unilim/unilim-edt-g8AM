/**
 * Règle du mot de passe personnel, reprise de l'ancienne application
 * (AuthController::$excludedUsernames).
 *
 * À la création d'un compte, un mot de passe provisoire est posé. La personne doit ensuite
 * choisir le sien à sa première connexion — sauf pour les trois comptes de service, qui
 * gardent le leur.
 */
export const WITHOUT_PERSONAL_PASSWORD = ['admin', 'reader', 'extended'];

export function mustChoosePassword(user: {
  username: string;
  passwordHash: string | null;
}): boolean {
  if (WITHOUT_PERSONAL_PASSWORD.includes(user.username)) {
    return false;
  }
  return user.passwordHash === null;
}
