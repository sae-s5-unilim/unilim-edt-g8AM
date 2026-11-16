/**
 * Promotions à générer : celles cochées dans la fenêtre de génération, dans l'ordre de la liste
 * complète (A1, A2, A3). L'ordre compte : chaque promotion générée occupe des enseignants et des
 * salles pour les suivantes, l'ordre des cases cochées n'a donc pas à le changer.
 */
export function promotionsToGenerate<T extends { id: number }>(
  promotions: readonly T[],
  selectedIds: Iterable<number>,
): T[] {
  const selected = new Set(selectedIds);
  return promotions.filter((promotion) => selected.has(promotion.id));
}
