import { TOTAL_SLOTS } from './gridTime';

/** Tailles de la grille de l'emploi du temps, en pixels. */
export interface DisplaySizes {
  /** Hauteur d'un créneau de 30 minutes dans la vue verticale. */
  slotHeight: number;
  /** Largeur d'un créneau de 30 minutes dans la vue horizontale. */
  slotWidth: number;
  /** Hauteur minimale d'un jour dans la vue horizontale. */
  dayRowMinHeight: number;
  /** Hauteur minimale de la ligne d'un groupe dans un jour de la vue horizontale. */
  groupLineMinHeight: number;
}

const NORMAL_SIZES: DisplaySizes = {
  slotHeight: 28,
  slotWidth: 60,
  dayRowMinHeight: 110,
  groupLineMinHeight: 24,
};

/**
 * La vue compacte rapproche les créneaux pour que la semaine ou toute la promotion tienne plus
 * facilement à l'écran (#286, #287). Le texte garde sa taille : le détail reste au survol.
 */
const COMPACT_SIZES: DisplaySizes = {
  slotHeight: 18,
  slotWidth: 36,
  dayRowMinHeight: 70,
  groupLineMinHeight: 20,
};

/** Place disponible pour la grille, en pixels. */
export interface GridSpace {
  width: number;
  /** Hauteur de la fenêtre : la page défile, la grille peut l'occuper presque toute. */
  height: number;
}

/** Hauteur gardée pour le titre de la semaine, la légende et l'en-tête des jours. */
const RESERVED_HEIGHT = 280;
/** Colonnes du jour et des groupes, à gauche de la vue horizontale, marges comprises. */
const RESERVED_WIDTH = 220;
const DAYS_COUNT = 6;
/** Au-delà, la vue compacte se confondrait avec la vue normale. */
const COMPACT_MAX_SLOT_HEIGHT = 24;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Math.floor(value), min), max);

/**
 * Tailles de la vue choisie. La vue compacte part de ses tailles serrées et grandit avec la place
 * disponible : elle reste entière à l'écran sans devenir minuscule sur un grand écran.
 */
export function displaySizes(compact: boolean, space?: GridSpace | null): DisplaySizes {
  if (!compact) return NORMAL_SIZES;
  if (!space) return COMPACT_SIZES;

  const height = space.height - RESERVED_HEIGHT;
  return {
    ...COMPACT_SIZES,
    slotHeight: clamp(height / TOTAL_SLOTS, COMPACT_SIZES.slotHeight, COMPACT_MAX_SLOT_HEIGHT),
    slotWidth: clamp(
      (space.width - RESERVED_WIDTH) / TOTAL_SLOTS,
      COMPACT_SIZES.slotWidth,
      NORMAL_SIZES.slotWidth,
    ),
    dayRowMinHeight: clamp(
      height / DAYS_COUNT,
      COMPACT_SIZES.dayRowMinHeight,
      NORMAL_SIZES.dayRowMinHeight,
    ),
  };
}

/**
 * Hauteur minimale d'un jour de la vue horizontale : elle grandit avec le nombre de lignes de
 * groupes, pour que chaque groupe et ses cours gardent une hauteur lisible (avec six demi-groupes,
 * 70 px ne laissaient qu'une douzaine de pixels par ligne en vue compacte).
 */
export function dayRowHeight(sizes: DisplaySizes, groupLines: number): number {
  return Math.max(sizes.dayRowMinHeight, groupLines * sizes.groupLineMinHeight);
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
