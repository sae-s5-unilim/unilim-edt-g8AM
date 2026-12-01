/**
 * Contrat de l'API pour les référentiels : utilisateurs, années, promotions et groupes,
 * salles, enseignants, enseignements, disponibilités, libellés.
 *
 * Pour chaque ressource : le schéma de ce que le front envoie (création, modification) et le
 * type de ce que l'API renvoie. Les modifications sont partielles : seuls les champs envoyés
 * changent.
 */
import { z } from 'zod';
import {
  availabilityKindSchema,
  availabilityNatureSchema,
  courseTypeSchema,
  DEFAULT_LUNCH_END_TIME,
  DEFAULT_LUNCH_MINUTES,
  DEFAULT_LUNCH_START_TIME,
  idSchema,
  OPENING_TIME,
  timeOfDayToMinutes,
  WEEKDAY_CLOSING_TIME,
  periodicitySchema,
  requiredText,
  roleSchema,
  timeOfDaySchema,
  weekdaySchema,
  type AvailabilityKind,
  type AvailabilityNature,
  type CourseType,
  type Periodicity,
  type Role,
  type TimeOfDay,
  type Weekday,
} from './common.js';

// ---------------------------------------------------------------------------
// Utilisateurs
// ---------------------------------------------------------------------------

export interface User {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  acronym: string;
  role: Role;
  /**
   * Souhaite rester dans la même salle entre deux cours : la préférence « Même salle pour un
   * enseignant » de la génération ne vise que les utilisateurs qui l'ont cochée.
   */
  wantsSameRoom: boolean;
  /**
   * Vrai s'il a une fiche enseignant (au moins une année). Il n'y a pas de rôle « enseignant » :
   * un administrateur qui enseigne est à la fois `ADMIN` et enseignant.
   */
  isTeacher: boolean;
  /** Vrai si le mot de passe définitif est posé ; faux tant qu'il ne reste que le provisoire. */
  hasPassword: boolean;
}

export const createUserSchema = z.object({
  username: requiredText(),
  email: z.email(),
  firstName: requiredText(),
  lastName: requiredText(),
  acronym: z.string().trim().min(1).max(3).toUpperCase(),
  role: roleSchema,
  /**
   * Absent : la base garde sa valeur (décoché à la création). Pas de `.default()` ici : le schéma
   * de modification en est dérivé, et un défaut remettrait la case à zéro à chaque modification.
   */
  wantsSameRoom: z.boolean().optional(),
});
export type CreateUser = z.infer<typeof createUserSchema>;
export const updateUserSchema = createUserSchema.partial();
export type UpdateUser = z.infer<typeof updateUserSchema>;

// ---------------------------------------------------------------------------
// Années, périodes, semaines, alertes
// ---------------------------------------------------------------------------

export interface Period {
  id: number;
  number: number;
}

export interface Week {
  id: number;
  yearId: number;
  number: number;
  /** Ex. « S12 ». */
  name: string;
  startDate?: string | null;
  endDate?: string | null;
  /**
   * Semaine réalisée : son emploi du temps ne se modifie plus et l'export des heures dues ne compte
   * que les semaines réalisées.
   */
  isCompleted: boolean;
}

/** `PATCH /api/weeks/:weekId` (ADMIN) : marque une semaine comme réalisée, ou la rouvre. */
export const updateWeekSchema = z.object({ isCompleted: z.boolean() });
export type UpdateWeek = z.infer<typeof updateWeekSchema>;

/** Refus d'une écriture sur l'emploi du temps d'une semaine réalisée. */
export const WEEK_COMPLETED_MESSAGE =
  'Cette semaine est marquée réalisée : rouvrez-la pour modifier son emploi du temps.';

export const SCHOOL_ZONES = ['Zone A', 'Zone B', 'Zone C', 'Corse'] as const;
export type SchoolZone = (typeof SCHOOL_ZONES)[number];

export interface Year {
  id: number;
  name: string;
  periodicity: Periodicity;
  startDate?: string | null;
  schoolZone?: string | null;
  /**
   * Pause déjeuner, du lundi au vendredi (#232) : chaque public et chaque enseignant garde au moins
   * `lunchMinutes` libres d'affilée entre `lunchStartTime` et `lunchEndTime`.
   */
  lunchStartTime: TimeOfDay;
  lunchEndTime: TimeOfDay;
  lunchMinutes: number;
  periods: Period[];
}

export const LUNCH_BREAK_MESSAGE =
  'La pause déjeuner doit tomber sur l’heure ou la demi-heure, entre 08:00 et 19:30, et sa durée (par 30 min) tenir dans sa fenêtre.';

/** Une pause cohérente : sur la grille de 30 min, dans la journée, durée dans la fenêtre. */
const lunchBreakIsConsistent = (start: TimeOfDay, end: TimeOfDay, minutes: number): boolean => {
  const startMinutes = timeOfDayToMinutes(start);
  const endMinutes = timeOfDayToMinutes(end);
  return (
    startMinutes % 30 === 0 &&
    endMinutes % 30 === 0 &&
    minutes % 30 === 0 &&
    startMinutes >= timeOfDayToMinutes(OPENING_TIME) &&
    endMinutes <= timeOfDayToMinutes(WEEKDAY_CLOSING_TIME) &&
    minutes > 0 &&
    minutes <= endMinutes - startMinutes
  );
};

export const createYearSchema = z
  .object({
    name: requiredText(),
    periodicity: periodicitySchema,
    /** Nombre de périodes à créer (par défaut 6 semestres ou 3 trimestres). */
    periodCount: z.number().int().min(1).max(12).optional(),
    /** Nombre de semaines à créer, nommées S1, S2… */
    weekCount: z.number().int().min(0).max(60).default(0),
    /** Date de rentrée (premier lundi de la première semaine de cours), au format AAAA-MM-JJ. */
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date au format AAAA-MM-JJ')
      .optional(),
    /** Zone scolaire (ex: « Zone A », « Zone B », « Zone C »). */
    schoolZone: z.string().trim().max(50).optional(),
    lunchStartTime: timeOfDaySchema.default(DEFAULT_LUNCH_START_TIME),
    lunchEndTime: timeOfDaySchema.default(DEFAULT_LUNCH_END_TIME),
    lunchMinutes: z.number().int().default(DEFAULT_LUNCH_MINUTES),
  })
  .refine(
    (value) => lunchBreakIsConsistent(value.lunchStartTime, value.lunchEndTime, value.lunchMinutes),
    {
      message: LUNCH_BREAK_MESSAGE,
      path: ['lunchEndTime'],
    },
  );
export type CreateYear = z.input<typeof createYearSchema>;

/**
 * Modification d'une année : nom, date de rentrée, zone scolaire, et pause déjeuner (fenêtre et
 * durée ensemble : les trois champs ou aucun).
 */
export const updateYearSchema = z
  .object({
    name: requiredText().optional(),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date au format AAAA-MM-JJ')
      .nullable()
      .optional(),
    schoolZone: z.string().trim().max(50).nullable().optional(),
    lunchStartTime: timeOfDaySchema.optional(),
    lunchEndTime: timeOfDaySchema.optional(),
    lunchMinutes: z.number().int().optional(),
  })
  .refine(
    (value) => {
      const { lunchStartTime, lunchEndTime, lunchMinutes } = value;
      if (
        lunchStartTime === undefined &&
        lunchEndTime === undefined &&
        lunchMinutes === undefined
      ) {
        return true;
      }
      return (
        lunchStartTime !== undefined &&
        lunchEndTime !== undefined &&
        lunchMinutes !== undefined &&
        lunchBreakIsConsistent(lunchStartTime, lunchEndTime, lunchMinutes)
      );
    },
    { message: LUNCH_BREAK_MESSAGE, path: ['lunchEndTime'] },
  );
export type UpdateYear = z.input<typeof updateYearSchema>;

/** Duplication d'une année : nom, et éventuellement date de rentrée et zone scolaire. */
export const cloneYearSchema = z.object({
  name: requiredText(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date au format AAAA-MM-JJ')
    .nullable()
    .optional(),
  schoolZone: z.string().trim().max(50).nullable().optional(),
});
export type CloneYear = z.input<typeof cloneYearSchema>;

export interface Holiday {
  id: number;
  yearId: number;
  name: string;
  startDate: string;
  endDate: string;
  isVacation: boolean;
  isActive: boolean;
}

export const createHolidaySchema = z.object({
  name: requiredText(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date de début au format AAAA-MM-JJ'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date de fin au format AAAA-MM-JJ'),
  isVacation: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type CreateHoliday = z.input<typeof createHolidaySchema>;

/** Modification partielle : sans les valeurs par défaut de la création, qui écraseraient les champs absents. */
export const updateHolidaySchema = z.object({
  name: requiredText().optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date de début au format AAAA-MM-JJ')
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date de fin au format AAAA-MM-JJ')
    .optional(),
  isVacation: z.boolean().optional(),
  isActive: z.boolean().optional(),
});
export type UpdateHoliday = z.infer<typeof updateHolidaySchema>;

/** Synchronisation des jours fériés : la zone scolaire est facultative (celle de l'année par défaut). */
export const syncHolidaysSchema = z.object({
  zone: z.enum(SCHOOL_ZONES).optional(),
});
export type SyncHolidays = z.infer<typeof syncHolidaysSchema>;

export interface Alert {
  id: number;
  yearId: number;
  message: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Promotions, groupes (TD), sous-groupes (TP)
// ---------------------------------------------------------------------------

export interface Subgroup {
  id: number;
  groupId: number;
  name: string;
  studentsCount: number;
  archived: boolean;
}

export interface Group {
  id: number;
  promotionId: number;
  name: string;
  archived: boolean;
  subgroups: Subgroup[];
}

export interface Promotion {
  id: number;
  yearId: number;
  name: string;
  /** Périodes suivies (ex. semestres 1 et 2 pour une BUT1). */
  periodIds: number[];
  groups: Group[];
}

export const createPromotionSchema = z.object({
  name: requiredText(),
  periodIds: z.array(idSchema).min(1, 'au moins une période'),
});
export type CreatePromotion = z.infer<typeof createPromotionSchema>;
export const updatePromotionSchema = createPromotionSchema.partial();
export type UpdatePromotion = z.infer<typeof updatePromotionSchema>;

export const createGroupSchema = z.object({ name: requiredText() });
export type CreateGroup = z.infer<typeof createGroupSchema>;
export const updateGroupSchema = z.object({
  name: requiredText().optional(),
  archived: z.boolean().optional(),
});
export type UpdateGroup = z.infer<typeof updateGroupSchema>;

/** `?includeArchived=true` : garder les groupes et sous-groupes archivés dans la réponse. */
export const includeArchivedQuerySchema = z.object({
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});
export type IncludeArchivedQuery = z.output<typeof includeArchivedQuerySchema>;

export const createSubgroupSchema = z.object({
  name: requiredText(),
  studentsCount: z.number().int().min(0).default(0),
});
export type CreateSubgroup = z.input<typeof createSubgroupSchema>;
export const updateSubgroupSchema = z.object({
  name: requiredText().optional(),
  studentsCount: z.number().int().min(0).optional(),
  archived: z.boolean().optional(),
});
export type UpdateSubgroup = z.infer<typeof updateSubgroupSchema>;

// ---------------------------------------------------------------------------
// Salles
// ---------------------------------------------------------------------------

export interface Room {
  id: number;
  name: string;
  seatCapacity: number;
  computerCapacity: number;
  examCapacity: number;
}

export const createRoomSchema = z.object({
  name: requiredText(),
  seatCapacity: z.number().int().min(0),
  computerCapacity: z.number().int().min(0),
  examCapacity: z.number().int().min(0),
});
export type CreateRoom = z.infer<typeof createRoomSchema>;
export const updateRoomSchema = createRoomSchema.partial();
export type UpdateRoom = z.infer<typeof updateRoomSchema>;

// ---------------------------------------------------------------------------
// Disponibilités et indisponibilités (salles et enseignants)
// ---------------------------------------------------------------------------

export interface Availability {
  id: number;
  /** Semaine concernée ; les disponibilités récurrentes de salle et d'enseignant sont matérialisées par semaine. */
  weekId: number | null;
  /** Vrai si l'indisponibilité a été saisie comme récurrente (s'applique à toutes les semaines). */
  recurrent?: boolean;
  /** Identifiant de la série regroupant les lignes d'une même règle récurrente. */
  seriesId?: string | null;
  kind: AvailabilityKind;
  nature: AvailabilityNature;
  weekday: Weekday;
  startTime: TimeOfDay;
  endTime: TimeOfDay;
  /** Motif de l'indisponibilité, facultatif : affiché quand elle grise une salle ou un enseignant. */
  reason?: string | null;
}

/** Motif facultatif d'une indisponibilité : vide ou espaces seuls valent « sans motif ». */
const availabilityReasonSchema = z.string().trim().max(200).nullish();

const availabilityFields = z.object({
  weekId: idSchema.nullable().default(null),
  recurrent: z.boolean().default(false),
  seriesId: z.string().nullable().optional(),
  kind: availabilityKindSchema.default('UNAVAILABLE'),
  nature: availabilityNatureSchema.default('STRICT'),
  weekday: weekdaySchema,
  startTime: timeOfDaySchema,
  endTime: timeOfDaySchema,
  reason: availabilityReasonSchema,
});
const endAfterStart = {
  check: (a: { startTime: string; endTime: string }) => a.startTime < a.endTime,
  params: { path: ['endTime'], message: "l'heure de fin doit être après l'heure de début" },
};

export const createAvailabilitySchema = availabilityFields.refine(
  endAfterStart.check,
  endAfterStart.params,
);
export type CreateAvailability = z.input<typeof createAvailabilitySchema>;

/** Pour une salle, l'année est précisée (les salles sont communes à toutes les années). */
export const createRoomAvailabilitySchema = availabilityFields
  .extend({ yearId: idSchema })
  .refine(endAfterStart.check, endAfterStart.params);
/** Une salle récurrente (`weekId: null` ou `recurrent: true`) est enregistrée pour chaque semaine de l'année. */
export type CreateRoomAvailability = z.input<typeof createRoomAvailabilitySchema>;

export const updateAvailabilitySeriesSchema = z
  .object({
    kind: availabilityKindSchema.default('UNAVAILABLE'),
    // Sans valeur, la nature de la série ne change pas.
    nature: availabilityNatureSchema.optional(),
    weekday: weekdaySchema,
    startTime: timeOfDaySchema,
    endTime: timeOfDaySchema,
    // Absent : le motif de la série ne change pas ; vide : il est effacé.
    reason: availabilityReasonSchema,
  })
  .refine(endAfterStart.check, endAfterStart.params);
export type UpdateAvailabilitySeries = z.input<typeof updateAvailabilitySeriesSchema>;

export interface AvailabilityConflictCheckItem {
  id?: number;
  weekId?: number | null;
  weekIds?: number[];
  recurrent?: boolean;
  kind?: AvailabilityKind;
  weekday: Weekday;
  startTime: string;
  endTime: string;
}

export interface AvailabilityConflictResult {
  conflictingItem: AvailabilityConflictCheckItem;
  reason: string;
}

const WEEKDAY_NAMES: Record<Weekday, string> = {
  MONDAY: 'lundi',
  TUESDAY: 'mardi',
  WEDNESDAY: 'mercredi',
  THURSDAY: 'jeudi',
  FRIDAY: 'vendredi',
  SATURDAY: 'samedi',
};

export const timeToMinutes = (time: string): number => {
  const parts = time.split(':').map(Number);
  const h = parts[0] ?? 0;
  const m = parts[1] ?? 0;
  return h * 60 + m;
};

const formatTimeRange = (startTime: string, endTime: string): string =>
  `${startTime.slice(0, 5)} - ${endTime.slice(0, 5)}`;

const formatWeekLabel = (weekId?: number | null): string =>
  weekId == null ? 'toutes les semaines' : `semaine ${weekId}`;

const formatKindLabel = (kind: AvailabilityKind): string => {
  if (kind === 'AVAILABLE') return 'disponible uniquement';
  if (kind === 'PREFERRED') return 'créneau souhaité';
  return 'indisponible';
};

/**
 * Détecte si deux plages de disponibilité sont en conflit :
 * - Même jour de la semaine
 * - Même niveau de récurrence (deux règles récurrentes ou deux règles exceptionnelles sur la même semaine) :
 *   une règle exceptionnelle ne rentre pas en conflit avec une règle récurrente car elle est prioritaire.
 * - Créneaux horaires qui se chevauchent (strictement)
 */
export function checkAvailabilityConflict(
  a: AvailabilityConflictCheckItem,
  b: AvailabilityConflictCheckItem,
): AvailabilityConflictResult | null {
  if (a === b) {
    return null;
  }
  if (a.id !== undefined && b.id !== undefined && a.id === b.id) {
    return null;
  }
  if (a.weekday !== b.weekday) {
    return null;
  }
  const isRecurrentA = Boolean(a.recurrent) || a.weekId == null;
  const isRecurrentB = Boolean(b.recurrent) || b.weekId == null;
  if (isRecurrentA !== isRecurrentB) {
    return null;
  }
  const weeksA =
    a.weekIds && a.weekIds.length > 0 ? a.weekIds : a.weekId != null ? [a.weekId] : null;
  const weeksB =
    b.weekIds && b.weekIds.length > 0 ? b.weekIds : b.weekId != null ? [b.weekId] : null;
  if (weeksA !== null && weeksB !== null && !weeksA.some((w) => weeksB.includes(w))) {
    return null;
  }
  const startA = timeToMinutes(a.startTime);
  const endA = timeToMinutes(a.endTime);
  const startB = timeToMinutes(b.startTime);
  const endB = timeToMinutes(b.endTime);

  const timesOverlap = startA < endB && startB < endA;
  if (!timesOverlap) {
    return null;
  }

  const kindA: AvailabilityKind = a.kind ?? 'UNAVAILABLE';
  const kindB: AvailabilityKind = b.kind ?? 'UNAVAILABLE';
  // Un créneau souhaité (PREFERRED) peut affiner une plage disponible uniquement (AVAILABLE) sans conflit.
  if (
    (kindA === 'PREFERRED' && kindB === 'AVAILABLE') ||
    (kindA === 'AVAILABLE' && kindB === 'PREFERRED')
  ) {
    return null;
  }

  const dayName = WEEKDAY_NAMES[b.weekday] ?? b.weekday;
  const weekLabel = formatWeekLabel(isRecurrentB ? null : b.weekId);
  const timeLabel = formatTimeRange(b.startTime, b.endTime);

  if (kindA !== kindB) {
    return {
      conflictingItem: b,
      reason: `Conflit de disponibilité : une règle opposée (${formatKindLabel(kindB)}) existe déjà le ${dayName} (${weekLabel}, ${timeLabel}).`,
    };
  }

  return {
    conflictingItem: b,
    reason: `Conflit de plage horaire : ce créneau chevauche une règle existante (${formatKindLabel(kindB)}) le ${dayName} (${weekLabel}, ${timeLabel}).`,
  };
}

/**
 * Recherche un conflit entre un élément et une liste d'éléments existants.
 */
export function findAvailabilityConflict(
  item: AvailabilityConflictCheckItem,
  existingList: AvailabilityConflictCheckItem[],
): AvailabilityConflictResult | null {
  for (const existing of existingList) {
    const conflict = checkAvailabilityConflict(item, existing);
    if (conflict) {
      return conflict;
    }
  }
  return null;
}

/**
 * Vérifie qu'une liste de disponibilités ne contient aucun conflit interne.
 */
export function validateAvailabilitiesList(
  list: AvailabilityConflictCheckItem[],
): AvailabilityConflictResult | null {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const conflict = checkAvailabilityConflict(list[i]!, list[j]!);
      if (conflict) {
        return conflict;
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Enseignants
// ---------------------------------------------------------------------------

/**
 * Catégorie de personnel, commune à toutes les années et réglée dans les Configurations : elle
 * fixe les heures dues (page Service) et les plafonds que le solveur applique à ses enseignants.
 */
export interface TeacherCategory {
  id: number;
  name: string;
  /** Heures dues sur l'année, en équivalent TD ; `null` quand la catégorie n'en a pas. */
  dueHours: number | null;
  weeklyMaxHours: number;
  dailyMaxHours: number;
  /** Cours d'affilée au plus, sans pause. */
  maxConsecutiveCourses: number;
  /** Le solveur regroupe les cours sur le moins de jours possible (personne venue de l'extérieur). */
  groupDays: boolean;
  /** Enseignants rattachés, toutes années confondues : une catégorie utilisée ne se supprime pas. */
  teacherCount: number;
}

/** La catégorie telle qu'elle accompagne un enseignant. */
export type TeacherCategoryRef = Pick<TeacherCategory, 'id' | 'name' | 'dueHours'>;

export const teacherCategoryInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Donnez un nom à la catégorie.').max(60),
    dueHours: z.number().min(0).max(2000).nullable(),
    weeklyMaxHours: z.number().int().min(1).max(60),
    dailyMaxHours: z.number().int().min(1).max(12),
    maxConsecutiveCourses: z.number().int().min(1).max(12),
    groupDays: z.boolean(),
  })
  .refine((value) => value.dailyMaxHours <= value.weeklyMaxHours, {
    message: 'Le maximum par jour ne peut pas dépasser celui de la semaine.',
    path: ['dailyMaxHours'],
  });
export type TeacherCategoryInput = z.infer<typeof teacherCategoryInputSchema>;

/** Un utilisateur qui enseigne une année donnée. Nom et trigramme viennent de son compte. */
export interface Teacher {
  id: number;
  yearId: number;
  userId: number;
  acronym: string;
  firstName: string;
  lastName: string;
  category: TeacherCategoryRef | null;
}

export const createTeacherSchema = z.object({
  userId: idSchema,
  categoryId: idSchema.nullable().optional(),
});
export type CreateTeacher = z.infer<typeof createTeacherSchema>;

export const updateTeacherSchema = z.object({
  categoryId: idSchema.nullable().optional(),
});
export type UpdateTeacher = z.infer<typeof updateTeacherSchema>;

// ---------------------------------------------------------------------------
// Enseignements
// ---------------------------------------------------------------------------

/** Volume horaire prévu, en heures : formation initiale et, si elle existe, continue. */
export interface HourVolume {
  initial: number;
  continued: number | null;
}

export interface Teaching {
  id: number;
  yearId: number;
  /** Semestre (ou trimestre) de l'enseignement. */
  periodId: number | null;
  /**
   * Enseignement sur toute l'année de cette promotion (EE1A pour BUT1) : il apparaît dans chacune
   * de ses périodes. Toujours vide quand `periodId` est renseigné.
   */
  promotionId: number | null;
  apogeeCode: string;
  title: string;
  cm: HourVolume;
  td: HourVolume;
  tp: HourVolume;
  cmRequiresComputers: boolean;
  tdRequiresComputers: boolean;
  tpRequiresComputers: boolean;
  /**
   * Un cours de cet enseignement peut avoir lieu sans enseignant (SAÉ, Portfolio) : la génération
   * le place en autonomie s'il n'a pas d'enseignant ou si son enseignant a atteint ses heures.
   */
  allowsAutonomy: boolean;
}

const hourVolumeSchema = z.object({
  initial: z.number().min(0),
  continued: z.number().min(0).nullable().default(null),
});

const ONE_PERIOD_MESSAGE =
  "Un enseignement a un semestre ou toute l'année d'une promotion, pas les deux";

export const createTeachingSchema = z
  .object({
    periodId: idSchema.nullable().default(null),
    promotionId: idSchema.nullable().default(null),
    apogeeCode: z.string().trim().min(1).max(10),
    title: requiredText(500),
    cm: hourVolumeSchema,
    td: hourVolumeSchema,
    tp: hourVolumeSchema,
    cmRequiresComputers: z
      .boolean()
      .nullish()
      .transform((v) => v ?? false),
    tdRequiresComputers: z
      .boolean()
      .nullish()
      .transform((v) => v ?? false),
    tpRequiresComputers: z
      .boolean()
      .nullish()
      .transform((v) => v ?? true),
    allowsAutonomy: z
      .boolean()
      .nullish()
      .transform((v) => v ?? false),
  })
  .refine((t) => t.periodId === null || t.promotionId === null, {
    message: ONE_PERIOD_MESSAGE,
    path: ['promotionId'],
  });
export type CreateTeaching = z.input<typeof createTeachingSchema>;
/**
 * Choisir un semestre retire la promotion et inversement : l'API vide l'autre champ s'il n'est pas
 * envoyé.
 */
export const updateTeachingSchema = z
  .object({
    periodId: idSchema.nullable().optional(),
    promotionId: idSchema.nullable().optional(),
    apogeeCode: z.string().trim().min(1).max(10).optional(),
    title: requiredText(500).optional(),
    cm: hourVolumeSchema.optional(),
    td: hourVolumeSchema.optional(),
    tp: hourVolumeSchema.optional(),
    cmRequiresComputers: z.boolean().optional(),
    tdRequiresComputers: z.boolean().optional(),
    tpRequiresComputers: z.boolean().optional(),
    allowsAutonomy: z.boolean().optional(),
  })
  .refine((t) => t.periodId == null || t.promotionId == null, {
    message: ONE_PERIOD_MESSAGE,
    path: ['promotionId'],
  });
export type UpdateTeaching = z.input<typeof updateTeachingSchema>;

/** Salle possible pour un enseignement et un type de cours. */
export interface TeachingRoom {
  roomId: number;
  courseType: CourseType;
}
export const setTeachingRoomsSchema = z.array(
  z.object({ roomId: idSchema, courseType: courseTypeSchema }),
);
export type SetTeachingRooms = z.infer<typeof setTeachingRoomsSchema>;

/** Affectation d'un enseignant à un enseignement selon le type de cours. */
export interface TeacherTeachingAssignment {
  teacherId: number;
  teachingId: number;
  courseType: CourseType;
  /** Heures prévues. Null = totalité des heures du programme national pour ce type. */
  hours: number | null;
  teaching?: {
    id: number;
    apogeeCode: string;
    title: string;
    cm: HourVolume;
    td: HourVolume;
    tp: HourVolume;
  };
  teacher?: {
    id: number;
    userId: number;
    acronym: string;
    firstName: string;
    lastName: string;
  };
}

export const teacherTeachingItemSchema = z.object({
  teachingId: idSchema,
  courseType: courseTypeSchema,
  hours: z.number().min(0).nullable().default(null),
});
export type TeacherTeachingItem = z.infer<typeof teacherTeachingItemSchema>;

export const setTeacherTeachingsSchema = z.object({
  assignments: z.array(teacherTeachingItemSchema),
});
export type SetTeacherTeachings = z.infer<typeof setTeacherTeachingsSchema>;

export const teachingTeacherItemSchema = z.object({
  teacherId: idSchema,
  courseType: courseTypeSchema,
  hours: z.number().min(0).nullable().default(null),
});
export type TeachingTeacherItem = z.infer<typeof teachingTeacherItemSchema>;

/** Enseignants rattachés à un enseignement (remplace la liste entière). */
export const setTeachingTeachersSchema = z.object({
  assignments: z.array(teachingTeacherItemSchema).optional(),
  teacherIds: z.array(idSchema).optional(),
});
export type SetTeachingTeachers = z.infer<typeof setTeachingTeachersSchema>;

// ---------------------------------------------------------------------------
// Affichage : libellés et couleurs des types de cours
// ---------------------------------------------------------------------------

export interface Label {
  id: number;
  originalName: string;
  customName: string | null;
}
export const updateLabelSchema = z.object({
  customName: z.string().trim().max(255).nullable(),
});
export type UpdateLabel = z.infer<typeof updateLabelSchema>;

export interface CourseTypeStyle {
  courseType: CourseType;
  name: string;
  color: string;
  position: number;
}
