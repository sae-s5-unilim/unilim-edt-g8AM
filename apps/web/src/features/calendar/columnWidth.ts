import { SlotType } from '@/types/models/calendars';

/** Largeur d'un créneau TD ou TP du calendrier prévisionnel, en pixels. */
export const SLOT_WIDTH = 96;

/**
 * Bande laissée libre au bout de chaque case TD ou TP quand le calendrier est modifiable : on peut
 * toujours y cliquer pour ajouter un créneau, même quand la case est pleine.
 */
export const ADD_ROOM = 48;

/** Les CM sont moins nombreux que les TD et TP : créneau et bande d'ajout plus étroits. */
export const CM_SLOT_WIDTH = 72;
export const CM_ADD_ROOM = 32;

/** Étiquette d'un public (« BUT1 », « G1 », « G1A ») devant sa case, et écart entre deux niveaux. */
export const LABEL_WIDTH = 44;
export const LEVEL_GAP = 8;

/** Largeur minimale d'une case TD ou TP ; une case CM n'en a pas. */
export const MIN_CELL_WIDTH = 384;

/** Largeur d'un créneau selon le type de sa case. */
export function slotWidth(type: SlotType | null): number {
  return type === SlotType.CM ? CM_SLOT_WIDTH : SLOT_WIDTH;
}

/** Bande d'ajout au bout d'une case modifiable, selon son type. */
export function addRoom(type: SlotType | null): number {
  return type === SlotType.CM ? CM_ADD_ROOM : ADD_ROOM;
}

/**
 * Largeur d'une colonne (CM, TD ou TP) : celle de sa case la plus remplie, plus la bande d'ajout si
 * le calendrier est modifiable. Une colonne TD ou TP garde au moins `MIN_CELL_WIDTH`. L'en-tête et
 * les cases s'en servent tous deux pour rester alignés.
 */
export function columnWidth(biggest: number, editable: boolean, type: SlotType): number {
  const width = biggest * slotWidth(type) + (editable ? addRoom(type) : 0);
  return type === SlotType.CM ? width : Math.max(MIN_CELL_WIDTH, width);
}

/**
 * Largeur d'une colonne d'en-tête : l'étiquette du public et la case. Les colonnes TD et TP
 * commencent par l'écart qui les sépare de la case précédente : chaque bandeau s'arrête au bord de
 * ses cases, et le dernier (TP) ne dépasse pas.
 */
export function headerWidth(biggest: number, editable: boolean, type: SlotType): number {
  const gapBefore = type === SlotType.CM ? 0 : LEVEL_GAP;
  return gapBefore + LABEL_WIDTH + columnWidth(biggest, editable, type);
}
