/**
 * Un cours réparti sur plusieurs salles (jumelage, évaluation trop nombreuse pour une salle) reste
 * un seul cours, mais s'affiche en autant de parties que de salles : chacune porte le nom de sa
 * salle, toutes au même moment. Un cours sans salle ou à une seule salle s'affiche en une partie.
 */
export interface RoomPart {
  /** Nom affiché dans cette partie. */
  roomLabel: string;
  /** Début de la partie dans la place du cours, en fraction (0 = début, 1 = fin). */
  offset: number;
  /** Taille de la partie, en fraction de la place du cours. */
  size: number;
}

export function roomParts(rooms: readonly { name: string }[], fallbackLabel: string): RoomPart[] {
  if (rooms.length <= 1) {
    return [{ roomLabel: fallbackLabel, offset: 0, size: 1 }];
  }
  return rooms.map((room, index) => ({
    roomLabel: room.name,
    offset: index / rooms.length,
    size: 1 / rooms.length,
  }));
}
