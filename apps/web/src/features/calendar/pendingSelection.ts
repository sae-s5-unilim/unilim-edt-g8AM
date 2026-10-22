/**
 * Ajoute à une liste d'identifiants celui qui est choisi dans la liste déroulante mais pas encore
 * ajouté avec le bouton « Ajouter » (#289).
 *
 * Renvoie la même liste (même référence) quand il n'y a rien à ajouter : choix vide, identifiant
 * invalide ou déjà présent. Les écrans l'appellent à l'enregistrement, pour qu'un clic oublié sur
 * « Ajouter » ne fasse pas perdre la saisie.
 */
export function addPendingId(
  selectedIds: number[],
  pending: number | string | null | undefined,
): number[] {
  if (pending === '' || pending === null || pending === undefined) {
    return selectedIds;
  }
  const id = Number(pending);
  if (!Number.isInteger(id) || id <= 0 || selectedIds.includes(id)) {
    return selectedIds;
  }
  return [...selectedIds, id];
}
