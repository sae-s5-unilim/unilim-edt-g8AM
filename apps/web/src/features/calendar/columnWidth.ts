/** Largeur d'un créneau du calendrier prévisionnel, en pixels. */
export const SLOT_WIDTH = 96;

/**
 * Bande laissée libre au bout de chaque case quand le calendrier est modifiable : on peut toujours y
 * cliquer pour ajouter un créneau, même quand la case est pleine.
 */
export const ADD_ROOM = 48;

/**
 * Largeur d'une colonne (CM, TD ou TP) : celle de sa case la plus remplie, plus la bande d'ajout si
 * le calendrier est modifiable. L'en-tête et les cases s'en servent tous deux pour rester alignés.
 */
export function columnWidth(biggest: number, editable: boolean): number {
  return biggest * SLOT_WIDTH + (editable ? ADD_ROOM : 0);
}
