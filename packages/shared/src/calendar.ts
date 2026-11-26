/**
 * Contrat de l'API pour le calendrier prévisionnel : les créneaux (`Slot`).
 *
 * Un créneau dit « cet enseignement, pour ce public, cette semaine, ce type de cours, cette
 * durée, avec ces enseignants ». Il ne dit pas quand : c'est la génération ou un placement à la
 * main qui pose le cours dans la grille (voir `timetable.ts`).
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
} from './common.js';
import type { TimetableTeacher } from './timetable.js';

/**
 * Un créneau du fichier CSV que l'import n'a pas écrit : il dépassait la capacité horaire de la
 * semaine, ou son public est introuvable.
 */
export interface SkippedSlot {
  /** Nom de la semaine, ex. « S5 ». */
  weekName: string;
  teachingCode: string;
  teachingTitle: string;
  courseType: CourseType;
  /** Nom du public (promotion, groupe ou sous-groupe), ou le code du fichier s'il est introuvable. */
  audience: string;
  durationMinutes: number;
  teacherName: string | null;
  /** Message en français : quel public aurait dépassé quel maximum, ou pourquoi le public est introuvable. */
  reason: string;
}

/** Réponse de `POST /years/:yearId/slots/csv`. */
export interface CsvImportResult {
  success: boolean;
  /** Créneaux réellement écrits. */
  importedCount: number;
  weeksImpacted: number;
  /** Enseignements absents de l'année, créés avec un code Apogée temporaire. */
  createdTeachings: { id: number; title: string; apogeeCode: string }[];
  /**
   * Créneaux écartés, par semaine : d'abord ceux refusés par la capacité, puis ceux dont le
   * public est introuvable, chacun dans l'ordre du fichier.
   */
  skippedSlots: SkippedSlot[];
}

export interface Slot {
  id: number;
  weekId: number;
  teachingId: number;
  teaching: { id: number; title: string; apogeeCode: string };
  courseType: CourseType;
  durationMinutes: number;
  /** Public : exactement l'un des trois, la base le vérifie. */
  promotionId: number | null;
  groupId: number | null;
  subgroupId: number | null;
  promotion: { id: number; name: string } | null;
  group: { id: number; name: string } | null;
  subgroup: { id: number; name: string } | null;
  teachers: TimetableTeacher[];
  substituteTeacherId: number | null;
  isNeutralized: boolean;
  isEvaluation: boolean;
  /** Évaluation : tiers temps compris dans la durée (vrai) ou ajouté (faux), voir `tiersTemps.ts`. */
  isExtraTimeIncluded: boolean;
  /** Tiers temps saisi à la main, en minutes ; `null` : calculé. */
  extraTimeMinutes: number | null;
  isAutonomous: boolean;
  isReplaced: boolean;
  /** Salles déclarées possibles pour cet enseignement et ce type de cours. */
  possibleRoomIds: number[];
  /** Cours placé issu de ce créneau, s'il existe déjà. */
  timetableEntryId: number | null;
}

/**
 * Le type de cours impose son public : un CM s'adresse à une promotion, un TD à un groupe, un
 * TP à un sous-groupe. Règle reprise de l'ancienne application.
 */
const audienceMatchesCourseType = (value: {
  courseType: CourseType;
  promotionId?: number | null;
  groupId?: number | null;
  subgroupId?: number | null;
}): boolean => {
  switch (value.courseType) {
    case 'CM':
      return value.promotionId != null;
    case 'TD':
      return value.groupId != null;
    case 'TP':
      return value.subgroupId != null;
    default:
      // Une SAÉ s'adresse à n'importe lequel des trois publics.
      return value.promotionId != null || value.groupId != null || value.subgroupId != null;
  }
};

const AUDIENCE_MESSAGE =
  'Le public ne correspond pas au type de cours : promotion pour un CM, groupe pour un TD, sous-groupe pour un TP.';

export const createSlotSchema = z
  .object({
    weekId: idSchema,
    teachingId: idSchema,
    courseType: courseTypeSchema,
    durationMinutes: durationMinutesSchema,
    promotionId: idSchema.nullish(),
    groupId: idSchema.nullish(),
    subgroupId: idSchema.nullish(),
    teacherIds: z.array(idSchema).default([]),
    substituteTeacherId: idSchema.nullish(),
    isNeutralized: z.boolean().default(false),
    isEvaluation: z.boolean().default(false),
    ...extraTimeCreateFields,
    isAutonomous: z.boolean().default(false),
    isReplaced: z.boolean().default(false),
  })
  .refine(
    (value) =>
      [value.promotionId, value.groupId, value.subgroupId].filter((id) => id != null).length === 1,
    { message: 'Un créneau vise un seul public.', path: ['promotionId'] },
  )
  .refine(audienceMatchesCourseType, { message: AUDIENCE_MESSAGE, path: ['courseType'] })
  .refine((value) => !(value.isEvaluation && value.isAutonomous), {
    message: 'Un cours en autonomie ne peut pas être une évaluation.',
    path: ['isAutonomous'],
  });
export type CreateSlot = z.infer<typeof createSlotSchema>;

/** Modification d'un créneau : le public et la semaine ne changent pas. */
export const updateSlotSchema = z
  .object({
    durationMinutes: durationMinutesSchema.optional(),
    teacherIds: z.array(idSchema).optional(),
    substituteTeacherId: idSchema.nullish(),
    isNeutralized: z.boolean().optional(),
    isEvaluation: z.boolean().optional(),
    ...extraTimeUpdateFields,
    isAutonomous: z.boolean().optional(),
    isReplaced: z.boolean().optional(),
  })
  .refine((value) => !(value.isEvaluation && value.isAutonomous), {
    message: 'Un cours en autonomie ne peut pas être une évaluation.',
    path: ['isAutonomous'],
  });
export type UpdateSlot = z.infer<typeof updateSlotSchema>;

// ---------------------------------------------------------------------------
// Prévisionnel d'un enseignement
// ---------------------------------------------------------------------------

/**
 * Un public du calendrier prévisionnel, et ce qui y est saisi pour la semaine.
 *
 * L'arbre suit la hiérarchie : promotion (ses CM) -> groupes (leurs TD) -> sous-groupes
 * (leurs TP). Un public sans créneau apparaît quand même, avec une liste vide : le calendrier
 * affiche toujours toutes les lignes.
 */
export interface PlanningAudience {
  id: number;
  promotionId: number;
  name: string;
  type: CourseType;
  contents: PlanningContent[];
  groups?: PlanningAudience[];
}

/** Un créneau tel que l'affiche le calendrier prévisionnel. */
export interface PlanningContent {
  id: number;
  /** Durée en heures : le calendrier compte en heures, la base en minutes. */
  hours: number;
  type: CourseType;
  teachers: { id: number; code: string }[];
  teacherIds: number[];
  teacherCodes: string[];
  substituteId: number | null;
  isNeutralized: boolean;
  isEvaluation: boolean;
  isExtraTimeIncluded: boolean;
  extraTimeMinutes: number | null;
  isAutonomous: boolean;
  isReplaced: boolean;
  weekId: number;
  teachingId: number;
  /**
   * Salles déclarées possibles pour cet enseignement et ce type de cours. Un créneau
   * prévisionnel ne réserve pas de salle : il n'en indique que les candidates (#126).
   */
  possibleRoomIds: number[];
  promotionId?: number;
  groupId?: number;
  subgroupId?: number;
}

/** Une semaine du prévisionnel d'un enseignement. */
export interface TeachingPlanningWeek {
  id: number;
  /** Numéro de la semaine dans l'année. */
  week: number;
  name: string;
  groups: PlanningAudience[];
}

export interface TeachingPlanning {
  teachingId: number;
  /** Année de l'enseignement, dont les écrans ont besoin pour charger les enseignants. */
  year: { id: number };
  weeks: TeachingPlanningWeek[];
}

/**
 * Les heures ne sont pas récapitulées ici : le calendrier les additionne lui-même par public,
 * à partir des créneaux affichés, comme le faisait l'ancienne application. Un total calculé
 * côté API mélangerait les publics (six sous-groupes de TP comptés six fois).
 */

/** `GET /api/weeks/:weekId/available-teachers?courseType=TD` */
export const availableTeachersQuerySchema = z.object({
  teachingId: queryIdSchema.optional(),
});
export type AvailableTeachersQuery = z.infer<typeof availableTeachersQuerySchema>;

export interface AvailableTeacher extends TimetableTeacher {
  /** false quand l'enseignant s'est déclaré indisponible toute la semaine. */
  available: boolean;
  /** Heures déjà saisies pour lui cette semaine. */
  plannedHours: number;
}

/**
 * `POST /api/slots/check-availability`
 *
 * Qui est déjà pris sur un horaire donné. Le formulaire d'un cours s'en sert pour avertir avant
 * l'enregistrement, et pour griser les enseignants et les salles indisponibles.
 */
export const checkAvailabilitySchema = z
  .object({
    weekId: idSchema,
    weekday: weekdaySchema,
    startTime: timeOfDaySchema,
    endTime: timeOfDaySchema,
    /** Enseignants envisagés : seuls ceux-là sont nommés dans l'avertissement. */
    teacherIds: z.array(idSchema).default([]),
    /** Salles envisagées, même principe. */
    roomIds: z.array(idSchema).default([]),
    /** Cours en cours de modification : il ne doit pas se signaler lui-même. */
    excludeTimetableEntryId: idSchema.nullish(),
  })
  .refine((value) => value.startTime < value.endTime, {
    path: ['endTime'],
    message: 'l’heure de fin doit être après l’heure de début',
  });
export type CheckAvailability = z.infer<typeof checkAvailabilitySchema>;

/**
 * Pourquoi une salle est grisée sur un horaire : prise par un autre cours (`OCCUPIED`) ou rendue
 * inutilisable par une indisponibilité stricte (`UNAVAILABLE`). Jamais les deux : si les deux se
 * recouvrent, l'indisponibilité prime.
 */
export interface RoomBusyStatus {
  roomId: number;
  kind: 'OCCUPIED' | 'UNAVAILABLE';
  /**
   * Occupée : le ou les publics qui l'occupent (groupe, sous-groupe ou promotion). Indisponible : le
   * ou les motifs saisis. `null` quand on ne sait pas, le texte affiché se contente alors du statut.
   */
  detail: string | null;
}

export interface AvailabilityConflicts {
  /** Noms des enseignants choisis déjà pris, pour le message d'avertissement. */
  busyTeachers: string[];
  /** Noms des salles choisies déjà occupées. */
  busyRooms: string[];
  /** Tous les enseignants pris sur cet horaire, choisis ou non : sert à griser les listes. */
  allBusyTeacherIds: number[];
  /** Toutes les salles occupées ou indisponibles sur cet horaire. */
  allBusyRoomIds: number[];
  /** La cause de chaque salle de `allBusyRoomIds`, pour dire pourquoi elle est grisée. */
  roomStatuses: RoomBusyStatus[];
}
