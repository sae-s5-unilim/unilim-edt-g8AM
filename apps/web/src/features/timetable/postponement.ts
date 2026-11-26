import { WEEKDAY_LABELS, type TimetablePostponement } from '@unilim-edt/shared';

/** « 10:00 » + 90 min → « 11:30 ». */
function addMinutes(time: string, minutes: number): string {
  const [hours = 0, mins = 0] = time.split(':').map(Number);
  const total = hours * 60 + mins + minutes;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * Où l'autre cours d'un report est placé, pour le retrouver dans sa semaine :
 * « Cours le mardi de 10:00 à 12:00 ». Vide tant que ce cours est en attente.
 */
export function postponedPlacementLabel(postponement: TimetablePostponement): string | null {
  if (postponement.weekday === null || postponement.startTime === null) return null;
  const day = WEEKDAY_LABELS[postponement.weekday].toLowerCase();
  const end = addMinutes(postponement.startTime, postponement.durationMinutes);
  return `Cours le ${day} de ${postponement.startTime} à ${end}`;
}

/** Semaine d'où vient un cours reporté (« S2 »), pour son étiquette ; `null` pour les autres. */
export function postponedFromWeek(
  postponement: TimetablePostponement | null | undefined,
): string | null {
  return postponement?.role === 'COPY' ? postponement.weekName : null;
}
