/**
 * Contrat de l'API pour l'emploi du temps : les cours placés dans une semaine.
 *
 * Un cours placé (`TimetableEntry`) vient en général d'un créneau prévisionnel (`slotId`), mais
 * il peut aussi avoir été ajouté à la main. Tant que le jour et l'heure sont vides, le cours
 * existe sans être posé dans la grille.
 */
import { z } from 'zod';
import {
  courseTypeSchema,
  durationMinutesSchema,
  extraTimeCreateFields,
  extraTimeUpdateFields,
  idSchema,
  queryIdSchema,
  timeOfDaySchema,
  weekdaySchema,
  type CourseType,
  type TimeOfDay,
  type Weekday,
} from './common.js';

export interface TimetableRoom {
  id: number;
  name: string;
}

export interface TimetableTeacher {
  id: number;
  acronym: string;
  firstName: string;
  lastName: string;
}

/**
 * Report d'un cours vers une autre semaine. `REFERENCE` : le cours est resté en place, gelé, et
 * `entryId` désigne sa copie ; `COPY` : le cours est la copie, et `entryId` désigne la référence.
 */
export interface TimetablePostponement {
  role: 'REFERENCE' | 'COPY';
  /** L'autre cours du report. */
  entryId: number;
  weekId: number;
  weekName: string;
  /** Placement de l'autre cours : vide tant qu'il est en attente. */
  weekday: Weekday | null;
  startTime: TimeOfDay | null;
  durationMinutes: number;
}

export interface TimetableEntry {
  id: number;
  weekId: number;
  /** Créneau prévisionnel d'origine, vide pour un cours ajouté à la main. */
  slotId: number | null;
  teachingId: number;
  teaching: { id: number; title: string; apogeeCode: string };
  courseType: CourseType;
  /** Public : toujours une promotion, éventuellement précisée par un groupe ou un sous-groupe. */
  promotionId: number;
  promotion?: { id: number; name: string };
  groupId: number | null;
  subgroupId: number | null;
  group: { id: number; name: string } | null;
  subgroup: { id: number; name: string } | null;
  /** Vides tant que le cours n'est pas posé dans la grille. */
  weekday: Weekday | null;
  startTime: TimeOfDay | null;
  durationMinutes: number;
  isNeutralized: boolean;
  isEvaluation: boolean;
  /** Évaluation : tiers temps compris dans la durée (vrai) ou ajouté (faux), voir `tiersTemps.ts`. */
  isExtraTimeIncluded: boolean;
  /** Tiers temps saisi à la main, en minutes ; `null` : calculé. */
  extraTimeMinutes: number | null;
  isAutonomous: boolean;
  /** La génération automatique ne déplace pas ce cours et ne l'efface pas. */
  isLocked: boolean;
  /** Pourquoi la génération n'a pas pu le placer ; null s'il est placé ou mis en attente à la main. */
  unplacedReason: string | null;
  isReplaced: boolean;
  /** Vide pour un cours qui n'a pas été reporté. */
  postponement: TimetablePostponement | null;
  rooms: TimetableRoom[];
  teachers: TimetableTeacher[];
}

/** Un cours reporté (la référence) est gelé tant que sa copie existe. */
export const POSTPONED_REFERENCE_MESSAGE =
  'Ce cours a été reporté : il est gelé tant que sa copie existe. Supprimez la copie pour le modifier.';

/** Une copie reportée garde les informations de son original : seuls son placement et ses salles changent. */
export const POSTPONED_COPY_MESSAGE =
  'Ce cours est un report : seuls son placement et ses salles peuvent être modifiés (public, enseignants et durée restent ceux de l’original).';

/** `POST /api/timetable-entries/:id/postpone` : reporte un cours en attente à une autre semaine. */
export const postponeTimetableEntrySchema = z.object({
  weekId: idSchema,
});
export type PostponeTimetableEntry = z.infer<typeof postponeTimetableEntrySchema>;

/**
 * `GET /api/timetable-entries?weekId=3&groupId=12`
 *
 * Le public (ou l'enseignant) est obligatoire, et un seul à la fois. Demander un groupe renvoie aussi les cours
 * de sa promotion ; demander un sous-groupe renvoie en plus ceux de son groupe : un étudiant
 * de sous-groupe assiste bien aux CM de sa promotion et aux TD de son groupe.
 * Demander un enseignant (`teacherId`) renvoie l'ensemble de ses cours sur la semaine (ou sur l'année si weekId
 * est omis), toutes promotions confondues.
 */
export const listTimetableEntriesQuerySchema = z
  .object({
    weekId: queryIdSchema.optional(),
    promotionId: queryIdSchema.optional(),
    groupId: queryIdSchema.optional(),
    subgroupId: queryIdSchema.optional(),
    teacherId: queryIdSchema.optional(),
  })
  .refine(
    (query) =>
      [query.promotionId, query.groupId, query.subgroupId, query.teacherId].filter(
        (value) => value !== undefined,
      ).length === 1,
    {
      message: 'Indiquer exactement un filtre : promotionId, groupId, subgroupId ou teacherId.',
    },
  )
  .refine((query) => query.teacherId !== undefined || query.weekId !== undefined, {
    message: 'weekId est obligatoire sauf en recherche par enseignant.',
  });
export type ListTimetableEntriesQuery = z.infer<typeof listTimetableEntriesQuerySchema>;

/** Jour et heure vont ensemble : un cours est posé, ou il ne l'est pas. */
const placementFields = {
  weekday: weekdaySchema.nullish(),
  startTime: timeOfDaySchema.nullish(),
};

const placementIsConsistent = (value: {
  weekday?: Weekday | null;
  startTime?: TimeOfDay | null;
}): boolean => (value.weekday == null) === (value.startTime == null);

const PLACEMENT_MESSAGE = 'Le jour et l’heure de début vont ensemble.';

/** Réponse 409 : le placement est possible, mais enfreint des règles à confirmer (`force`). */
export const PLACEMENT_CONFIRMATION_MESSAGE = 'Placement à confirmer';

/** Un verrou fige un emplacement : un cours en attente n'en a pas. */
export const LOCK_WITHOUT_PLACEMENT_MESSAGE =
  'Un cours en attente ne peut pas être verrouillé : placez-le d’abord dans la grille.';

export const createTimetableEntrySchema = z
  .object({
    promotionId: idSchema,
    groupId: idSchema.nullish(),
    subgroupId: idSchema.nullish(),
    teachingId: idSchema,
    courseType: courseTypeSchema,
    durationMinutes: durationMinutesSchema,
    isNeutralized: z.boolean().default(false),
    isEvaluation: z.boolean().default(false),
    ...extraTimeCreateFields,
    isAutonomous: z.boolean().default(false),
    isLocked: z.boolean().default(false),
    isReplaced: z.boolean().default(false),
    roomIds: z.array(idSchema).default([]),
    teacherIds: z.array(idSchema).default([]),
    ...placementFields,
  })
  .refine(placementIsConsistent, { message: PLACEMENT_MESSAGE, path: ['startTime'] })
  .refine((value) => value.groupId == null || value.subgroupId == null, {
    message: 'Un cours vise un groupe ou un sous-groupe, pas les deux.',
    path: ['subgroupId'],
  })
  .refine((value) => !(value.isEvaluation && value.isAutonomous), {
    message: 'Un cours en autonomie ne peut pas être une évaluation.',
    path: ['isAutonomous'],
  })
  .refine((value) => !value.isLocked || value.weekday != null, {
    message: LOCK_WITHOUT_PLACEMENT_MESSAGE,
    path: ['isLocked'],
  });
export type CreateTimetableEntry = z.infer<typeof createTimetableEntrySchema>;

/** Déplacement ou retouche d'un cours : seuls les champs envoyés changent. */
export const updateTimetableEntrySchema = z
  .object({
    durationMinutes: durationMinutesSchema.optional(),
    isNeutralized: z.boolean().optional(),
    isEvaluation: z.boolean().optional(),
    ...extraTimeUpdateFields,
    isAutonomous: z.boolean().optional(),
    isLocked: z.boolean().optional(),
    isReplaced: z.boolean().optional(),
    roomIds: z.array(idSchema).optional(),
    teacherIds: z.array(idSchema).optional(),
    /**
     * Public du cours, dans sa promotion. Pour le changer, envoyer les deux champs :
     * `groupId` pour un groupe, `subgroupId` pour un sous-groupe, les deux à `null` pour la
     * promotion entière. Un seul des deux peut être renseigné. La promotion ne change pas.
     */
    groupId: idSchema.nullable().optional(),
    subgroupId: idSchema.nullable().optional(),
    /**
     * Confirme un placement qui n'enfreint que des règles qu'on peut passer outre (un enseignant
     * indisponible). Sans lui, l'API répond 409 avec ces règles pour demander confirmation.
     */
    force: z.boolean().optional(),
    ...placementFields,
  })
  .refine(
    (value) =>
      !('weekday' in value || 'startTime' in value) ||
      placementIsConsistent(value as { weekday?: Weekday | null; startTime?: TimeOfDay | null }),
    { message: PLACEMENT_MESSAGE, path: ['startTime'] },
  )
  .refine((value) => value.groupId == null || value.subgroupId == null, {
    message: 'Un cours vise un groupe ou un sous-groupe, pas les deux.',
    path: ['subgroupId'],
  })
  .refine((value) => !(value.isEvaluation && value.isAutonomous), {
    message: 'Un cours en autonomie ne peut pas être une évaluation.',
    path: ['isAutonomous'],
  });
export type UpdateTimetableEntry = z.infer<typeof updateTimetableEntrySchema>;

/**
 * Paramètres pour `GET /api/weeks/:weekId/placement-options?timetableId=...` (#58).
 */
export const placementOptionsQuerySchema = z.object({
  timetableId: queryIdSchema,
});
export type PlacementOptionsQuery = z.infer<typeof placementOptionsQuerySchema>;

/**
 * Matrice des créneaux où un cours peut être posé dans la semaine.
 * Indexé par jour (0 = Lundi à 5 = Samedi), puis heure « HH:MM » -> booléen.
 *
 * `reasons` explique, avec le même index, pourquoi un créneau est refusé : une phrase par règle
 * enfreinte (public, enseignant ou salle déjà pris, avec le cours qui gêne ; pause déjeuner...).
 * Un créneau disponible n'y figure pas.
 *
 * `forceable` marque, avec le même index, les créneaux refusés seulement pour des règles qu'on
 * peut passer outre après confirmation (un enseignant indisponible). Les autres n'y figurent pas.
 */
export const placementOptionsResponseSchema = z.object({
  availability: z.record(z.coerce.number(), z.record(z.string(), z.boolean())),
  reasons: z.record(z.coerce.number(), z.record(z.string(), z.array(z.string()))),
  forceable: z.record(z.coerce.number(), z.record(z.string(), z.literal(true))),
  duration: z.number().int().positive(),
});
export type PlacementOptionsResponse = z.infer<typeof placementOptionsResponseSchema>;

/**
 * `GET /api/weeks/:weekId/waiting-counts` : nombre de cours en attente (sans jour ni heure)
 * d'une semaine, par public. Chaque public compte ce que la zone d'attente affiche quand on le
 * choisit : une promotion, tous ses cours ; un groupe, les siens et ceux de sa promotion ; un
 * sous-groupe, les siens, ceux de son groupe et ceux de sa promotion. Les nombres ne
 * s'additionnent donc pas.
 * Clés : identifiant du public ; un public absent n'a aucun cours en attente.
 */
export interface WaitingCounts {
  promotions: Record<string, number>;
  groups: Record<string, number>;
  subgroups: Record<string, number>;
}

/**
 * `GET /api/weeks/:weekId/absent-teachers` : un cours posé dans la grille alors qu'un de ses
 * enseignants est indisponible à ce moment.
 */
export interface AbsentTeacherEntry {
  id: number;
  title: string;
  courseType: CourseType;
  /** Nom de la promotion, du groupe ou du sous-groupe. */
  audience: string;
  weekday: Weekday;
  startTime: TimeOfDay;
  /** Noms des enseignants indisponibles. */
  teachers: string[];
}

/** `GET /api/years/:yearId/week-entry-counts?promotionId=` : la promotion est obligatoire. */
export const weekEntryCountsQuerySchema = z.object({
  promotionId: queryIdSchema,
});
export type WeekEntryCountsQuery = z.infer<typeof weekEntryCountsQuerySchema>;

/**
 * Cours d'une promotion dans une semaine de l'année : posés dans la grille (`placed`) ou en
 * attente (`waiting`, sans jour ni heure). Une référence reportée ne compte ni dans l'un ni dans
 * l'autre : sa copie, dans l'autre semaine, est le cours à placer. Une ligne par semaine de
 * l'année, dans l'ordre des numéros, y compris les semaines sans cours.
 */
export const weekEntryCountSchema = z.object({
  weekId: idSchema,
  placed: z.number().int().nonnegative(),
  waiting: z.number().int().nonnegative(),
});
export type WeekEntryCount = z.infer<typeof weekEntryCountSchema>;
