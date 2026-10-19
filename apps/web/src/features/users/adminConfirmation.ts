/**
 * Créer un compte administrateur donne tous les droits : l'écran demande une confirmation.
 * Seule la création est concernée, l'édition ne propose pas le rôle administrateur.
 */
export function needsAdminConfirmation(isEditing: boolean, roleId: string): boolean {
  return !isEditing && roleId === 'ADMIN';
}
