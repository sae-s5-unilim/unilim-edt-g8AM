/**
 * Contrat de l'API pour la génération des emplois du temps.
 *
 * L'API ne résout rien elle-même : elle dépose une demande (un « ticket ») que le worker
 * `solver/` dépile. L'écran suit l'avancement en relisant le ticket, ce qui évite d'attendre
 * la fin d'une résolution qui peut durer plusieurs minutes.
 */
import { z } from 'zod';
import { courseTypeSchema, idSchema, type CourseType } from './common.js';

// ---------------------------------------------------------------------------
// Contraintes et préférences
// ---------------------------------------------------------------------------

/**
 * Identifiants repris tels quels du solveur : ils sont relus par `solver/generation.py`,
 * les renommer demanderait de le modifier.
 */
export const generationConstraintIds = [
  'USE_CONSTRAINT_SATURDAY',
  'USE_CONSTRAINT_INDISPO_TEACHERS',
  'USE_CONSTRAINT_INDISPO_ROOMS',
  'USE_CONSTRAINT_ROOM_TOO_SMALL',
  'USE_CONSTRAINT_ROOM_TOO_SMALL_PC',
  'USE_CONSTRAINT_REQUIRED_ROOM',
  'USE_CONSTRAINT_TEACHER_HOURS_LIMIT',
  'USE_CONSTRAINT_TEACHER_DAILY_HOURS_LIMIT',
  'USE_CONSTRAINT_TEACHER_CONSECUTIVE_LIMIT',
  'USE_PREF_CM_MORNING',
  'USE_PREF_17_19H',
  'USE_PREF_GROUP_COURSES',
  'USE_PREF_THURSDAY_AFTERNOON',
  'USE_PREF_COURSES_MORNING',
  'USE_PREF_TEACHER_SAME_ROOM',
  'USE_PREF_GROUP_SAME_ROOM',
  'USE_PREF_EVITER_TROUS',
  'USE_PREF_EVITER_TROUS_ENSEIGNANT',
  'USE_PREF_SAME_AS_PREVIOUS_WEEK',
  'USE_PREF_CM_BEFORE_TD_TP',
  'USE_PREF_TEACHER_FEW_DAYS',
  'USE_PREF_CM_DAILY_LIMIT',
] as const;

export const generationConstraintIdSchema = z.enum(generationConstraintIds);
export type GenerationConstraintId = z.infer<typeof generationConstraintIdSchema>;

export interface GenerationConstraint {
  id: GenerationConstraintId;
  name: string;
  description: string;
  /** Valeur proposée par défaut dans l'écran de génération. */
  enabled: boolean;
  /** Une préférence est souhaitable ; une contrainte est obligatoire. */
  preference: boolean;
}

/**
 * Contraintes proposées à l'utilisateur. Celles qui ne figurent pas ici (un cours à la fois
 * par salle, par enseignant et par groupe) sont toujours appliquées et ne se désactivent pas.
 */
export const GENERATION_CONSTRAINTS: readonly GenerationConstraint[] = [
  {
    id: 'USE_CONSTRAINT_SATURDAY',
    name: 'Pas de samedi',
    description: 'Évite de placer des cours le samedi.',
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_CONSTRAINT_INDISPO_TEACHERS',
    name: 'Indisponibilités des enseignants',
    description: "Respecte les créneaux d'indisponibilité saisis pour les enseignants.",
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_CONSTRAINT_INDISPO_ROOMS',
    name: 'Indisponibilités des salles',
    description: "Respecte les créneaux d'indisponibilité saisis pour les salles.",
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_CONSTRAINT_ROOM_TOO_SMALL',
    name: 'Capacité des salles',
    description: "Vérifie que la salle peut accueillir l'effectif du groupe.",
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_CONSTRAINT_ROOM_TOO_SMALL_PC',
    name: 'Ordinateurs en salle',
    description: "Vérifie le nombre d'ordinateurs quand le cours en demande.",
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_CONSTRAINT_REQUIRED_ROOM',
    name: 'Salles imposées',
    description: 'Respecte les salles possibles déclarées pour un enseignement.',
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_CONSTRAINT_TEACHER_HOURS_LIMIT',
    name: 'Volume horaire hebdomadaire',
    description:
      'Respecte le volume horaire hebdomadaire maximum des enseignants en fonction de leur statut.',
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_CONSTRAINT_TEACHER_DAILY_HOURS_LIMIT',
    name: 'Volume horaire quotidien',
    description:
      'Respecte le volume horaire quotidien maximum des enseignants en fonction de leur statut.',
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_CONSTRAINT_TEACHER_CONSECUTIVE_LIMIT',
    name: 'Cours consécutifs maximum',
    description:
      'Limite le nombre de cours consécutifs pour un enseignant en fonction de son statut.',
    enabled: true,
    preference: false,
  },
  {
    id: 'USE_PREF_CM_MORNING',
    name: 'Cours magistraux le matin',
    description: 'Préfère placer les CM le matin.',
    enabled: false,
    preference: true,
  },
  {
    id: 'USE_PREF_17_19H',
    name: 'Éviter 17 h 30 - 19 h 30',
    description:
      'Favorise le placement des cours avant 17 h 30 et minimise au maximum les créneaux en fin de journée.',
    enabled: true,
    preference: true,
  },
  {
    id: 'USE_PREF_GROUP_COURSES',
    name: 'Grouper les cours',
    description: "Préfère réunir les cours d'un même groupe sur la même journée.",
    enabled: false,
    preference: true,
  },
  {
    id: 'USE_PREF_THURSDAY_AFTERNOON',
    name: 'Éviter le jeudi après-midi',
    description: 'Préfère laisser le jeudi après-midi libre.',
    enabled: true,
    preference: true,
  },
  {
    id: 'USE_PREF_COURSES_MORNING',
    name: 'Privilégier le placement le matin',
    description:
      "Préfère placer les cours le matin, sans empêcher un placement l'après-midi quand il le faut.",
    enabled: false,
    preference: true,
  },
  {
    id: 'USE_PREF_TEACHER_SAME_ROOM',
    name: 'Même salle pour un enseignant',
    description:
      "Favorise le maintien d'un enseignant dans la même salle pour ses cours consécutifs.",
    enabled: true,
    preference: true,
  },
  {
    id: 'USE_PREF_GROUP_SAME_ROOM',
    name: 'Même salle pour un groupe',
    description:
      "Favorise le maintien d'un groupe d'étudiants dans la même salle pour ses cours consécutifs.",
    enabled: false,
    preference: true,
  },
  {
    id: 'USE_PREF_EVITER_TROUS',
    name: 'Éviter les trous pour les groupes',
    description:
      'Minimise les créneaux libres entre le premier et le dernier cours de la journée pour chaque groupe.',
    enabled: true,
    preference: true,
  },
  {
    id: 'USE_PREF_EVITER_TROUS_ENSEIGNANT',
    name: 'Éviter les trous pour les enseignants',
    description:
      'Minimise les créneaux libres entre le premier et le dernier cours de la journée pour chaque enseignant.',
    enabled: true,
    preference: true,
  },
  {
    id: 'USE_PREF_SAME_AS_PREVIOUS_WEEK',
    name: 'Mêmes créneaux que la semaine précédente',
    description:
      'Reprend, quand rien d’autre ne départage, le jour et l’heure qu’avait chaque cours la semaine précédente.',
    enabled: true,
    preference: true,
  },
  {
    id: 'USE_PREF_CM_BEFORE_TD_TP',
    name: 'CM avant TD et TP',
    description:
      'Pour chaque ressource, place les cours magistraux (CM) avant les travaux dirigés (TD) et pratiques (TP).',
    enabled: true,
    preference: true,
  },
  {
    id: 'USE_PREF_TEACHER_FEW_DAYS',
    name: 'Regrouper les cours des enseignants',
    description:
      'Place les cours de chaque enseignant sur le moins de jours possible, en priorité pour les vacataires.',
    enabled: true,
    preference: true,
  },
  {
    id: 'USE_PREF_CM_DAILY_LIMIT',
    name: 'Répartir les CM sur la semaine',
    description:
      'Évite les journées chargées en cours magistraux : au-delà du nombre d’heures de CM choisi par jour, le solveur répartit les CM sur d’autres jours quand il le peut.',
    enabled: true,
    preference: true,
  },
];

/** Contraintes retenues pour une génération : identifiant -> activée ou non. */
export const generationConstraintsSchema = z.record(generationConstraintIdSchema, z.boolean());
export type GenerationConstraints = z.infer<typeof generationConstraintsSchema>;

/** Valeurs proposées par défaut, quand la demande n'en précise aucune. */
export const defaultGenerationConstraints = (): GenerationConstraints =>
  Object.fromEntries(
    GENERATION_CONSTRAINTS.map((constraint) => [constraint.id, constraint.enabled]),
  ) as GenerationConstraints;

/**
 * Réglages numériques d'une génération, à côté des cases à cocher. Une clé absente prend sa valeur
 * par défaut (`defaultGenerationParameters`). Le solveur relit les mêmes clés.
 */
export const generationParametersSchema = z.object({
  /** Heures de CM par jour au-delà desquelles la répartition est pénalisée (USE_PREF_CM_DAILY_LIMIT). */
  cmMaxHoursPerDay: z
    .number()
    .min(0.5)
    .max(11.5)
    .refine((hours) => Number.isInteger(hours * 2), {
      message: 'Un nombre d’heures par tranches de 30 min.',
    }),
  /** Durée de trou tolérée entre deux cours (0, 30, 60… min) pour éviter les trous. */
  maxToleratedGapMinutes: z
    .number()
    .int()
    .min(0)
    .max(360)
    .refine((minutes) => minutes % 30 === 0, {
      message: 'Une durée en minutes par tranches de 30 min.',
    }),
});
export type GenerationParameters = z.infer<typeof generationParametersSchema>;

export const DEFAULT_CM_MAX_HOURS_PER_DAY = 6;
export const DEFAULT_MAX_TOLERATED_GAP_MINUTES = 0;

/** Valeurs proposées par défaut, quand la demande n'en précise aucune. */
export const defaultGenerationParameters = (): GenerationParameters => ({
  cmMaxHoursPerDay: DEFAULT_CM_MAX_HOURS_PER_DAY,
  maxToleratedGapMinutes: DEFAULT_MAX_TOLERATED_GAP_MINUTES,
});

// ---------------------------------------------------------------------------
// Demandes de génération
// ---------------------------------------------------------------------------

export const createGenerationSchema = z.object({
  weekId: idSchema,
  /** Le worker ne touche qu'aux cours de cette promotion. */
  promotionId: idSchema,
  /**
   * true : repart des créneaux prévisionnels et remplace l'emploi du temps de la promotion.
   * false : conserve les cours déjà placés et complète autour.
   */
  fromScratch: z.boolean().default(true),
  constraints: generationConstraintsSchema.optional(),
  /** Réglages numériques ; ceux qui manquent prennent leur valeur par défaut. */
  parameters: generationParametersSchema.partial().optional(),
  /**
   * Identifiant du lancement, commun aux demandes d'un même clic sur « Générer » : il permet de les
   * annuler ensemble. Absent, l'API en crée un pour la demande seule.
   */
  batchId: z.uuid().optional(),
});
export type CreateGeneration = z.infer<typeof createGenerationSchema>;

export const generationStatusSchema = z.enum(['PENDING', 'RUNNING', 'DONE', 'FAILED', 'CANCELLED']);
export type GenerationStatus = z.infer<typeof generationStatusSchema>;

export const GENERATION_STATUS_LABELS: Record<GenerationStatus, string> = {
  PENDING: 'En attente',
  RUNNING: 'En cours',
  DONE: 'Terminée',
  FAILED: 'Échouée',
  CANCELLED: 'Annulée',
};

/** `POST /api/generations/batches/:batchId/cancel` : identifiant d'un lancement. */
export const generationBatchIdSchema = z.uuid();

/** Refus d'annuler un lancement dont plus aucune demande n'attend ni ne tourne. */
export const GENERATION_NOTHING_TO_CANCEL_MESSAGE =
  'La génération est terminée : il n’y a plus rien à annuler.';

/** Un cours que le solveur n'a pas su placer, et pourquoi. */
export interface GenerationError {
  slotId: number | null;
  courseCode: string | null;
  group: string | null;
  teacherIds: number[];
  courseType: CourseType | null;
  /** Code technique, ex. « INDISPO_TEACHER », « ROOM_TOO_SMALL », « NOT_SCHEDULED ». */
  code: string;
  /** Explication affichable telle quelle. */
  reason: string;
}

export const generationErrorSchema = z.object({
  slotId: idSchema.nullable(),
  courseCode: z.string().nullable(),
  group: z.string().nullable(),
  teacherIds: z.array(idSchema),
  courseType: courseTypeSchema.nullable(),
  code: z.string(),
  reason: z.string(),
});

export interface PreferenceScore {
  name: string;
  score: number;
  count?: number;
  unit?: string;
}

export interface Generation {
  id: number;
  /** Lancement auquel la demande appartient ; vide pour une demande ancienne. */
  batchId: string | null;
  weekId: number;
  promotionId: number;
  fromScratch: boolean;
  constraints: GenerationConstraints;
  /** Réglages numériques retenus, complétés par les valeurs par défaut. */
  parameters: GenerationParameters;
  status: GenerationStatus;
  /** Renseignées quand la génération est terminée : les cours restés sur le carreau. */
  errors: GenerationError[] | null;
  /** Nombre de cours écrits dans l'emploi du temps. */
  placedCount: number | null;
  /** Motif d'un échec du worker (données manquantes, erreur inattendue). */
  failureReason: string | null;
  /** Statut brut du solveur CP-SAT (OPTIMAL, FEASIBLE, INFEASIBLE, TIMEOUT, UNKNOWN). */
  solverStatus?: string | null;
  /** Libellé affichable pour le statut (optimal, meilleur trouvé dans le temps imparti, aucune solution). */
  solverStatusLabel?: string | null;
  /** Durée de résolution par le solveur en secondes. */
  durationSeconds?: number | null;
  /** Valeur de la fonction objectif CP-SAT. */
  objectiveValue?: number | null;
  /** Score et détail par préférence. */
  preferenceScores?: Record<string, PreferenceScore> | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

// ---------------------------------------------------------------------------
// Vérification avant une génération
// ---------------------------------------------------------------------------

/** `?promotionIds=1,2,3` : les promotions à générer ; absent, toutes celles de l'année. */
export const generationCheckQuerySchema = z.object({
  promotionIds: z
    .string()
    .regex(/^\d+(,\d+)*$/, 'Une liste d’identifiants séparés par des virgules.')
    .transform((list) => list.split(',').map(Number))
    .optional(),
});
export type GenerationCheckQuery = z.infer<typeof generationCheckQuerySchema>;

/** Un créneau du prévisionnel d'une semaine passée qui n'a ni cours placé, ni cours reporté. */
export interface GenerationCheckMissingSlot {
  slotId: number;
  weekId: number;
  weekName: string;
  promotionId: number;
  teachingTitle: string;
  courseType: CourseType;
  /** Public du créneau : la promotion, le groupe ou le sous-groupe. */
  audience: string;
  durationMinutes: number;
}

/** Volume horaire d'un groupe (ou d'un sous-groupe, ou d'un groupe sans sous-groupe) jusque-là. */
export interface GenerationCheckGroup {
  id: number;
  name: string;
  kind: 'group' | 'subgroup';
  /** Ce que le prévisionnel prévoyait pour lui, sur les semaines passées de l'année. */
  expectedMinutes: number;
  /** Ce qui est placé, ou reporté vers une autre semaine (un report compte comme présent). */
  coveredMinutes: number;
}

export interface GenerationCheckPromotion {
  promotionId: number;
  promotionName: string;
  groups: GenerationCheckGroup[];
  /** Vrai quand tous les groupes ont le même volume placé ou reporté. */
  isBalanced: boolean;
}

/**
 * `GET /api/weeks/:weekId/generation-check` : ce que l'on constate avant de générer la semaine,
 * sur les semaines précédentes de l'année. Un cours reporté compte comme déjà présent, sans
 * ajouter ses heures une seconde fois ; un créneau neutralisé n'a pas d'heures à placer.
 */
export interface GenerationCheck {
  weekId: number;
  missingSlots: GenerationCheckMissingSlot[];
  promotions: GenerationCheckPromotion[];
  /** Vrai s'il manque des cours placés ou si des groupes n'ont pas le même volume. */
  hasIssues: boolean;
}
