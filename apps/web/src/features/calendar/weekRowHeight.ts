/** Hauteur minimale d'une semaine du calendrier prévisionnel, en pixels (13 rem). */
export const MIN_WEEK_ROW_HEIGHT = 208;

/**
 * Hauteur d'une ligne de demi-groupe, en pixels. Une ligne vide en fait 18, mais un créneau (texte
 * `text-sm` de 20 px et bordure) la porte à 22 : on prend la plus grande pour que rien ne déborde.
 */
export const LEAF_ROW_HEIGHT = 22;

interface GroupWithChildren {
  groups?: GroupWithChildren[] | null;
}

/**
 * Nombre de lignes d'un groupe : un groupe sans sous-groupe compte pour une ligne, les autres pour
 * la somme de leurs sous-groupes.
 */
export function countLeaves(group: GroupWithChildren): number {
  const children = group.groups ?? [];
  if (children.length === 0) return 1;
  return children.reduce((total, child) => total + countLeaves(child), 0);
}

/**
 * Lignes que prend chacun des groupes d'un public : celles du plus grand d'entre eux. Tous les
 * groupes d'une promotion ont ainsi la même hauteur, même G8 qui n'a qu'un demi-groupe.
 */
export function leavesPerChild(group: GroupWithChildren): number {
  const children = group.groups ?? [];
  return children.length === 0 ? 1 : Math.max(...children.map(countLeaves));
}

/** Lignes d'un public quand chacun de ses groupes prend la hauteur du plus grand. */
export function evenLeaves(group: GroupWithChildren): number {
  const children = group.groups ?? [];
  return children.length === 0 ? 1 : children.length * leavesPerChild(group);
}

/**
 * Hauteur d'une semaine, commune à la colonne de gauche, à la grille et à la colonne de droite.
 * Les semaines à plusieurs promotions (une matière suivie par BUT1, BUT2 et BUT3) ont plus de
 * lignes que ne le permet la hauteur minimale : sans cela, elles débordent sur la semaine
 * suivante et les libellés se chevauchent (#334).
 */
export function weekRowHeight(week: { groups?: GroupWithChildren[] | null }): number {
  const leaves = (week.groups ?? []).reduce((total, group) => total + evenLeaves(group), 0);
  return Math.max(MIN_WEEK_ROW_HEIGHT, leaves * LEAF_ROW_HEIGHT);
}
