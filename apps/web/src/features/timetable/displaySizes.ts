/** Tailles de la grille de l'emploi du temps, en pixels. */
export interface DisplaySizes {
  /** Hauteur d'un créneau de 30 minutes dans la vue verticale. */
  slotHeight: number;
  /** Largeur d'un créneau de 30 minutes dans la vue horizontale. */
  slotWidth: number;
  /** Hauteur minimale d'un jour dans la vue horizontale. */
  dayRowMinHeight: number;
}

const NORMAL_SIZES: DisplaySizes = { slotHeight: 28, slotWidth: 60, dayRowMinHeight: 110 };

/**
 * La vue compacte rapproche les créneaux pour que la semaine ou toute la promotion tienne plus
 * facilement à l'écran (#286, #287). Le texte garde sa taille : le détail reste au survol.
 */
const COMPACT_SIZES: DisplaySizes = { slotHeight: 18, slotWidth: 36, dayRowMinHeight: 70 };

export function displaySizes(compact: boolean): DisplaySizes {
  return compact ? COMPACT_SIZES : NORMAL_SIZES;
}

const COMPACT_STORAGE_KEY = 'edt_timetable_compact';

/** Les deux méthodes de `Storage` dont on a besoin, pour pouvoir les remplacer dans les tests. */
export type CompactStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Relit le choix de la vue compacte. Le stockage du navigateur peut manquer ou lever une erreur
 * (navigation privée, données bloquées) : dans ce cas la vue normale s'affiche.
 */
export function readCompactPreference(storage: CompactStorage | undefined): boolean {
  try {
    return storage?.getItem(COMPACT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveCompactPreference(storage: CompactStorage | undefined, compact: boolean): void {
  try {
    storage?.setItem(COMPACT_STORAGE_KEY, String(compact));
  } catch {
    // Le choix ne sera simplement pas retenu.
  }
}
