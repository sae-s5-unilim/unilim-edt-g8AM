import { GENERATION_CONSTRAINTS } from '@unilim-edt/shared';

/**
 * Transforme les préférences cochées dans la fenêtre de génération en demande pour l'API.
 *
 * Les contraintes obligatoires (indisponibilités, capacité des salles, volume horaire…) ne se
 * décochent pas : elles sont toujours envoyées activées, qu'elles figurent ou non dans la sélection.
 * Une préférence est activée seulement si elle est cochée.
 */
export function buildConstraintMap(
  selected: Iterable<string>,
  catalogue: readonly { id: string; preference: boolean }[] = GENERATION_CONSTRAINTS,
): Record<string, boolean> {
  const chosen = new Set(selected);
  return Object.fromEntries(
    catalogue.map((constraint) => [
      constraint.id,
      constraint.preference ? chosen.has(constraint.id) : true,
    ]),
  );
}

/** Les deux préférences « même salle » : les cocher ensemble alourdit beaucoup la résolution. */
const SAME_ROOM_TEACHER = 'USE_PREF_TEACHER_SAME_ROOM';
const SAME_ROOM_GROUP = 'USE_PREF_GROUP_SAME_ROOM';

/**
 * Message d'avertissement quand la sélection est lourde pour le solveur, sinon `null`. Il n'empêche
 * pas de générer : il prévient seulement que la génération peut être bien plus longue, voire ne pas
 * aboutir.
 */
export function heavyConstraintsWarning(selected: Iterable<string>): string | null {
  const chosen = new Set(selected);
  if (chosen.has(SAME_ROOM_TEACHER) && chosen.has(SAME_ROOM_GROUP)) {
    return (
      'Attention : « Même salle pour un enseignant » et « Même salle pour un groupe » cochées ' +
      'ensemble alourdissent beaucoup la génération. Elle peut être bien plus longue, voire ne ' +
      'pas aboutir. Décochez-en une pour une génération plus rapide.'
    );
  }
  return null;
}
