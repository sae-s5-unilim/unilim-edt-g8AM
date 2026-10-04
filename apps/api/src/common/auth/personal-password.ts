/**
 * Règle du mot de passe personnel.
 *
 * À la création d'un compte ou à sa réinitialisation, seul un mot de passe provisoire est posé.
 * La personne doit ensuite choisir son mot de passe définitif avant d'accéder à l'application.
 * Aucun compte n'y échappe : les comptes de démo qui doivent se connecter directement reçoivent
 * leur mot de passe définitif dès le seed (voir prisma/seed/seed.ts).
 */
export function mustChoosePassword(user: { passwordHash: string | null }): boolean {
  return user.passwordHash === null;
}
