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
  idSchema,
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
}

export interface Year {
  id: number;
  name: string;
  periodicity: Periodicity;
  periods: Period[];
}

export const createYearSchema = z.object({
  name: requiredText(),
  periodicity: periodicitySchema,
  /** Nombre de périodes à créer (par défaut 6 semestres ou 3 trimestres). */
  periodCount: z.number().int().min(1).max(12).optional(),
  /** Nombre de semaines à créer, nommées S1, S2… */
  weekCount: z.number().int().min(0).max(60).default(0),
});
export type CreateYear = z.input<typeof createYearSchema>;

/** Duplication d'une année : seul le nom de la nouvelle année est à fournir. */
export const cloneYearSchema = z.object({
  name: requiredText(),
});
export type CloneYear = z.input<typeof cloneYearSchema>;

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
}

export interface Group {
  id: number;
  promotionId: number;
  name: string;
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
export const updateGroupSchema = createGroupSchema.partial();
export type UpdateGroup = z.infer<typeof updateGroupSchema>;

export const createSubgroupSchema = z.object({
  name: requiredText(),
  studentsCount: z.number().int().min(0).default(0),
});
export type CreateSubgroup = z.input<typeof createSubgroupSchema>;
export const updateSubgroupSchema = z.object({
  name: requiredText().optional(),
  studentsCount: z.number().int().min(0).optional(),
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
}

const availabilityFields = z.object({
  weekId: idSchema.nullable().default(null),
  recurrent: z.boolean().default(false),
  seriesId: z.string().nullable().optional(),
  kind: availabilityKindSchema.default('UNAVAILABLE'),
  nature: availabilityNatureSchema.default('STRICT'),
  weekday: weekdaySchema,
  startTime: timeOfDaySchema,
  endTime: timeOfDaySchema,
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
    nature: availabilityNatureSchema.optional(),
    weekday: weekdaySchema,
    startTime: timeOfDaySchema,
    endTime: timeOfDaySchema,
  })
  .refine(endAfterStart.check, endAfterStart.params);
export type UpdateAvailabilitySeries = z.input<typeof updateAvailabilitySeriesSchema>;

// ---------------------------------------------------------------------------
// Enseignants
// ---------------------------------------------------------------------------

export type TeacherStatus = 'RESEARCHER' | 'CONTRACTOR' | 'STAFF' | 'OTHER';

/** Un utilisateur qui enseigne une année donnée. Nom et trigramme viennent de son compte. */
export interface Teacher {
  id: number;
  yearId: number;
  userId: number;
  acronym: string;
  firstName: string;
  lastName: string;
  status: TeacherStatus | null;
}

export const teacherStatusSchema = z.enum(['RESEARCHER', 'CONTRACTOR', 'STAFF', 'OTHER']);

export const createTeacherSchema = z.object({
  userId: idSchema,
  status: teacherStatusSchema.nullable().optional(),
});
export type CreateTeacher = z.infer<typeof createTeacherSchema>;

export const updateTeacherSchema = z.object({
  status: teacherStatusSchema.nullable().optional(),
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
  periodId: number | null;
  apogeeCode: string;
  title: string;
  cm: HourVolume;
  td: HourVolume;
  tp: HourVolume;
  cmRequiresComputers: boolean;
  tdRequiresComputers: boolean;
  tpRequiresComputers: boolean;
}

const hourVolumeSchema = z.object({
  initial: z.number().min(0),
  continued: z.number().min(0).nullable().default(null),
});

export const createTeachingSchema = z.object({
  periodId: idSchema.nullable().default(null),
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
});
export type CreateTeaching = z.input<typeof createTeachingSchema>;
export const updateTeachingSchema = z.object({
  periodId: idSchema.nullable().optional(),
  apogeeCode: z.string().trim().min(1).max(10).optional(),
  title: requiredText(500).optional(),
  cm: hourVolumeSchema.optional(),
  td: hourVolumeSchema.optional(),
  tp: hourVolumeSchema.optional(),
  cmRequiresComputers: z.boolean().optional(),
  tdRequiresComputers: z.boolean().optional(),
  tpRequiresComputers: z.boolean().optional(),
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
