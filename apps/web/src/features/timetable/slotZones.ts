/**
 * Zones colorées affichées pendant un glisser-déposer : les créneaux consécutifs qui vérifient
 * la même condition (libre, ou possible après confirmation) sont fusionnés en une seule zone.
 */

import { SATURDAY_CLOSING_TIME, timeOfDayToMinutes } from '@unilim-edt/shared';

const SLOT_MINUTES = 30;
const OPENING_HOUR = 8;
/** Dernier début proposé : 19:00 en semaine, 12:30 le samedi (fermeture à 19:30 et 13:00). */
const LAST_START_MINUTES = 19 * 60;
const SATURDAY_LAST_START_MINUTES = timeOfDayToMinutes(SATURDAY_CLOSING_TIME) - SLOT_MINUTES;
const SATURDAY_INDEX = 5;

/** Plage continue de la grille, en minutes depuis minuit : de `start` inclus à `end` exclu. */
export interface MinuteRange {
  start: number;
  end: number;
}

/** « 08:30 » à partir de 510 minutes. */
const formatTime = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/**
 * Plages du jour `dayIndex` (0 = lundi) dont chaque créneau de 30 min vérifie `matches`. Les
 * créneaux voisins qui la vérifient forment une seule plage.
 */
export function matchingRanges(
  dayIndex: number,
  matches: (time: string) => boolean,
): MinuteRange[] {
  const lastStart = dayIndex === SATURDAY_INDEX ? SATURDAY_LAST_START_MINUTES : LAST_START_MINUTES;
  const ranges: MinuteRange[] = [];
  let current: MinuteRange | null = null;

  for (let start = OPENING_HOUR * 60; start <= lastStart; start += SLOT_MINUTES) {
    if (matches(formatTime(start))) {
      if (current) {
        current.end = start + SLOT_MINUTES;
      } else {
        current = { start, end: start + SLOT_MINUTES };
        ranges.push(current);
      }
    } else {
      current = null;
    }
  }

  return ranges;
}

/**
 * Place que le cours peut prendre, à partir des plages de débuts possibles : chaque plage va du
 * premier début à la fin du cours posé au dernier. Deux places qui se touchent n'en font qu'une.
 */
export function footprintRanges(starts: MinuteRange[], duration: number): MinuteRange[] {
  const footprints: MinuteRange[] = [];
  for (const range of starts) {
    const end = range.end - SLOT_MINUTES + duration;
    const last = footprints.at(-1);
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, end);
    } else {
      footprints.push({ start: range.start, end });
    }
  }
  return footprints;
}
