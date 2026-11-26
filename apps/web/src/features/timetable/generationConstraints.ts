import {
  GENERATION_CONSTRAINTS,
  generationParametersSchema,
  type GenerationParameters,
} from '@unilim-edt/shared';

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

/** Les deux préférences « même salle » : les cocher ensemble rend la résolution beaucoup trop longue. */
const SAME_ROOM_TEACHER = 'USE_PREF_TEACHER_SAME_ROOM';
const SAME_ROOM_GROUP = 'USE_PREF_GROUP_SAME_ROOM';

/** Préférences qui ne se cochent pas ensemble : chacune pointe vers celle qu'elle exclut. */
const INCOMPATIBLE: Readonly<Record<string, string>> = {
  [SAME_ROOM_TEACHER]: SAME_ROOM_GROUP,
  [SAME_ROOM_GROUP]: SAME_ROOM_TEACHER,
};

const NAMES: Readonly<Record<string, string>> = {
  [SAME_ROOM_TEACHER]: 'Même salle pour un enseignant',
  [SAME_ROOM_GROUP]: 'Même salle pour un groupe',
};

/**
 * Préférences à griser parce qu'une préférence incompatible est déjà cochée, avec la raison à
 * afficher. Les deux « même salle » ne se génèrent pas ensemble : le solveur y passe un temps
 * démesuré, souvent sans aboutir.
 */
export function incompatibleConstraints(selected: Iterable<string>): Record<string, string> {
  const reasons: Record<string, string> = {};
  for (const id of new Set(selected)) {
    const excluded = INCOMPATIBLE[id];
    if (!excluded) continue;
    reasons[excluded] =
      `Impossible avec « ${NAMES[id]} » : générer avec les deux ensemble prend un temps ` +
      'démesuré, souvent sans aboutir. Décochez-la pour choisir celle-ci.';
  }
  return reasons;
}

/**
 * Garde, dans l'ordre, les préférences qui ne sont pas incompatibles avec une préférence déjà
 * retenue : « Tout sélectionner » ne doit pas cocher deux préférences qui s'excluent.
 */
export function withoutIncompatible(ids: Iterable<string>): string[] {
  const kept: string[] = [];
  for (const id of ids) {
    const excluded = INCOMPATIBLE[id];
    if (excluded && kept.includes(excluded)) continue;
    kept.push(id);
  }
  return kept;
}

/** La préférence qui demande un nombre d'heures : son champ n'apparaît que pour elle. */
export const CM_DAILY_LIMIT = 'USE_PREF_CM_DAILY_LIMIT';
/** Préférences d'évitement des trous (groupes et enseignants) utilisant la tolérance de trou. */
export const AVOID_GROUP_GAPS = 'USE_PREF_EVITER_TROUS';
export const AVOID_TEACHER_GAPS = 'USE_PREF_EVITER_TROUS_ENSEIGNANT';

/** Heures de CM par jour acceptées : par tranches de 30 min, entre 30 min et 11 h 30. */
export function isValidCmMaxHours(hours: unknown): hours is number {
  return generationParametersSchema.shape.cmMaxHoursPerDay.safeParse(hours).success;
}

/** Durée de trou tolérée acceptée : en minutes par tranches de 30 min, entre 0 et 360 min. */
export function isValidMaxToleratedGapMinutes(minutes: unknown): minutes is number {
  return generationParametersSchema.shape.maxToleratedGapMinutes.safeParse(minutes).success;
}

/** Réglages numériques envoyés avec la demande : chaque réglage n'est envoyé que si sa préférence est cochée. */
export function buildGenerationParameters(
  selected: Iterable<string>,
  cmMaxHoursPerDay: number,
  maxToleratedGapMinutes?: number,
): Partial<GenerationParameters> {
  const chosen = new Set(selected);
  const params: Partial<GenerationParameters> = {};
  if (chosen.has(CM_DAILY_LIMIT) && isValidCmMaxHours(cmMaxHoursPerDay)) {
    params.cmMaxHoursPerDay = cmMaxHoursPerDay;
  }
  if (
    (chosen.has(AVOID_GROUP_GAPS) || chosen.has(AVOID_TEACHER_GAPS)) &&
    isValidMaxToleratedGapMinutes(maxToleratedGapMinutes)
  ) {
    params.maxToleratedGapMinutes = maxToleratedGapMinutes;
  }
  return params;
}
