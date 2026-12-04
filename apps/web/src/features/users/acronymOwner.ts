/**
 * Utilisateur qui a déjà cet acronyme, sans tenir compte de la casse, ou `null`. `exceptId` :
 * l'utilisateur en cours de modification, qui garde le sien.
 */
export function findAcronymOwner<T extends { id: number; acronym: string }>(
  users: readonly T[],
  acronym: string,
  exceptId?: number,
): T | null {
  const wanted = acronym.trim().toUpperCase();
  if (wanted === '') return null;
  return (
    users.find((user) => user.id !== exceptId && user.acronym.toUpperCase() === wanted) ?? null
  );
}
