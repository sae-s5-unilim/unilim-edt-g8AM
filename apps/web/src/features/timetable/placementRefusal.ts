const DAY_PHRASES: Record<string, string> = {
  Lundi: 'le lundi',
  Mardi: 'le mardi',
  Mercredi: 'le mercredi',
  Jeudi: 'le jeudi',
  Vendredi: 'le vendredi',
  Samedi: 'le samedi',
};

/** « 14:00 » -> « 14 h », « 08:30 » -> « 8 h 30 ». */
export function spokenTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  return minutes ? `${hours} h ${String(minutes).padStart(2, '0')}` : `${hours} h`;
}

export interface Refusal {
  day: string;
  time: string;
  /** Phrase de l'API qui explique le refus (une règle précise), si elle en a donné une. */
  reason?: string;
  /** Le créneau est hors de la grille : fermeture de l'établissement. */
  closed: boolean;
  /** Les disponibilités du cours ne sont pas encore arrivées (ou n'ont pas pu être lues). */
  unknown: boolean;
}

/**
 * Message affiché quand on dépose un cours sur un créneau où il ne peut pas aller : où on a
 * essayé de le poser, puis pourquoi. Sans explication précise, on le dit plutôt que de se taire.
 */
export function refusalMessage({ day, time, reason, closed, unknown }: Refusal): string {
  const where = `Impossible de placer ce cours ${DAY_PHRASES[day] ?? day} à ${spokenTime(time)}.`;
  if (closed) {
    return day === 'Samedi'
      ? `${where} L’établissement est fermé le samedi après 12 h.`
      : `${where} L’établissement est fermé après 19 h 30.`;
  }
  if (reason) return `${where} ${reason}`;
  if (unknown) {
    return `${where} Les disponibilités de ce cours n’ont pas pu être vérifiées, réessayez.`;
  }
  return `${where} Ce créneau n’est pas disponible pour ce cours.`;
}
