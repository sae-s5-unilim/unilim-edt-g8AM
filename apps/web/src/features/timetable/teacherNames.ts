import type { EdtEvent } from '@/types/models/edt';

/**
 * Prénom et nom des enseignants d'un cours, séparés par une virgule.
 *
 * Les cellules de la grille gardent le trigramme (place limitée) ; l'infobulle donne le nom
 * entier. Un enseignant dont le nom manque retombe sur son trigramme plutôt que sur du vide.
 */
export function teacherFullNames(event: EdtEvent): string {
  if (event.is_autonomous) {
    return 'Cours en autonomie';
  }
  return event.teachers
    .map((teacher) => {
      const fullName = `${teacher.user.firstname ?? ''} ${teacher.user.lastname ?? ''}`.trim();
      return fullName || teacher.user.acronym;
    })
    .join(', ');
}
