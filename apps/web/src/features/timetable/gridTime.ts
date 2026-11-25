/**
 * Heures, cases et couleurs communes aux deux grilles de l'emploi du temps (verticale et
 * horizontale) : une case dure une demi-heure, de 8 h à 20 h.
 */

import { SATURDAY_CLOSING_TIME, timeOfDayToMinutes } from '@unilim-edt/shared';
import type { EdtEvent } from '@/types/models/edt';

export const DAYS: string[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

export const START_HOUR = 8;
export const END_HOUR = 20;
export const SLOT_MINUTES = 30;
export const START_MINUTES = START_HOUR * 60;
export const END_MINUTES = END_HOUR * 60;
export const TOTAL_SLOTS = Math.ceil((END_MINUTES - START_MINUTES) / SLOT_MINUTES);
/** Fermeture du samedi (13:00), commune avec l'API et le solveur. */
export const SATURDAY_CLOSING_MINUTES = timeOfDayToMinutes(SATURDAY_CLOSING_TIME);
/** Fermeture des autres jours : plus aucun cours ne commence à 19:30. */
const WEEKDAY_CLOSING_MINUTES = 19 * 60 + 30;

/** « HH:MM » pour un nombre de minutes depuis minuit. */
export const formatTime = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

/** Minutes depuis minuit d'une heure « HH:MM » (ou « HH:MM:SS ») ; 0 si l'heure manque. */
export function parseTimeToMinutes(time: string | undefined): number {
  if (!time) return 0;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Heure de la case sous le pointeur, à `offset` pixels du début de la journée, pour des cases de
 * `slotSize` pixels : bornée à la première et à la dernière case.
 */
export const slotTimeAt = (offset: number, slotSize: number): string => {
  const slotIndex = Math.floor(offset / slotSize);
  const clampedIndex = Math.max(0, Math.min(slotIndex, TOTAL_SLOTS - 1));
  return formatTime(START_MINUTES + clampedIndex * SLOT_MINUTES);
};

/**
 * Heure sous le pointeur, en minutes depuis minuit (avec les fractions de case), à `offset` pixels
 * du début de la journée pour des cases de `slotSize` pixels.
 */
export const pointerMinutesAt = (offset: number, slotSize: number): number =>
  START_MINUTES + (offset / slotSize) * SLOT_MINUTES;

/** Case où aucun cours ne peut commencer : après la fermeture du jour. */
export const isBlockedSlot = (day: string, time: string): boolean => {
  const timeInMinutes = parseTimeToMinutes(time);
  return day === 'Samedi'
    ? timeInMinutes >= SATURDAY_CLOSING_MINUTES
    : timeInMinutes >= WEEKDAY_CLOSING_MINUTES;
};

/** Deux cours se chevauchent-ils (heures `debut` et `fin` calculées par l'adaptateur) ? */
export function eventsOverlap(event1: EdtEvent, event2: EdtEvent): boolean {
  const start1 = parseTimeToMinutes(event1.debut);
  const end1 = parseTimeToMinutes(event1.fin);
  const start2 = parseTimeToMinutes(event2.debut);
  const end2 = parseTimeToMinutes(event2.fin);

  return start1 < end2 && start2 < end1;
}

/** Code court d'une ressource (« R1.01 », « SAÉ 1.02 »…) tiré de son intitulé. */
export const extractResourceCode = (teachingTitle: string): string => {
  if (!teachingTitle) return 'N/A';

  if (teachingTitle.includes('|')) {
    return teachingTitle.split('|')[0].trim();
  }

  const match = teachingTitle.match(/^(SAÉ?\s*\d+\.\d+[A-Z]?|[RS]\d+\.\d+[A-Z]?)/i);
  if (match) {
    return match[1].trim();
  }

  return (
    teachingTitle
      .substring(0, 10)
      .replace(/[\s|\-:]+$/, '')
      .trim() || 'N/A'
  );
};

/** Couleur « #RRGGBB » éclaircie (pourcentage positif) ou assombrie (négatif). */
export function shadeColor(color: string, percent: number) {
  const num = Number.parseInt(color.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const r = (num >> 16) + amt;
  const g = ((num >> 8) & 0x00ff) + amt;
  const b = (num & 0x0000ff) + amt;

  return `#${(
    0x1000000 +
    (r < 255 ? (r < 0 ? 0 : r) : 255) * 0x10000 +
    (g < 255 ? (g < 0 ? 0 : g) : 255) * 0x100 +
    (b < 255 ? (b < 0 ? 0 : b) : 255)
  )
    .toString(16)
    .slice(1)}`;
}
