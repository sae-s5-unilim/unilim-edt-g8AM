import { formatTime } from './gridTime';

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

/** Message affiché en bas de l'écran quand un cours ne peut pas aller là où on l'a lâché. */
export interface PlacementRefusal {
  title: string;
  reasons: string[];
}

export interface Refusal {
  /** Code court du cours (« R1.02 »). */
  code: string;
  /** Le cours était posé dans la grille (il y revient) ou en attente (il y reste). */
  wasPlaced: boolean;
  day: string;
  /** Début et fin du cours là où on a voulu le poser, en minutes depuis minuit. */
  start: number;
  end: number;
  /** Phrases de l'API, une par règle enfreinte, si elle en a donné. */
  reasons?: string[];
  /** Le cours commencerait après la fermeture de l'établissement. */
  closed: boolean;
  /** Les disponibilités du cours ne sont pas encore arrivées (ou n'ont pas pu être lues). */
  unknown: boolean;
}

/**
 * Ce qui est arrivé au cours et où on a essayé de le poser, puis pourquoi, règle par règle. Sans
 * explication précise, on le dit plutôt que de se taire.
 */
export function refusalMessage(refusal: Refusal): PlacementRefusal {
  const { code, wasPlaced, day, start, end, reasons, closed, unknown } = refusal;
  const outcome = wasPlaced ? 'revient à sa place' : 'reste en attente';
  const where = `${DAY_PHRASES[day] ?? day} de ${spokenTime(formatTime(start))} à ${spokenTime(formatTime(end))}`;
  const title = `${code} ${outcome} : impossible ${where}`;
  if (reasons && reasons.length > 0) return { title, reasons };
  if (closed) {
    return {
      title,
      reasons: [
        day === 'Samedi'
          ? 'L’établissement ferme à 13 h le samedi.'
          : 'L’établissement ferme à 19 h 30.',
      ],
    };
  }
  if (unknown) {
    return {
      title,
      reasons: ['Les disponibilités de ce cours n’ont pas pu être vérifiées, réessayez.'],
    };
  }
  return { title, reasons: ['Ce créneau n’est pas disponible pour ce cours.'] };
}
