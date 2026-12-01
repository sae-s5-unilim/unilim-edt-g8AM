import { z } from 'zod';
import { fr } from 'zod/locales';

// Messages de validation en français, pour l'API comme pour les formulaires du front.
z.config(fr());

/** Identifiant numérique (clé primaire). */
export const idSchema = z.number().int().positive();

/**
 * Identifiant reçu dans une adresse (`?weekId=3`) : tout y est du texte, la valeur est donc
 * convertie avant d'être vérifiée.
 */
export const queryIdSchema = z.coerce.number().int().positive();

/** Heure de la journée au format « HH:MM », ex. « 08:30 ». */
export const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'heure attendue au format HH:MM (ex. 08:30)');
export type TimeOfDay = z.infer<typeof timeOfDaySchema>;

/** Durée en minutes, ex. 90 pour 1 h 30. */
export const durationMinutesSchema = z.number().int().positive();

/** Tiers temps d'une évaluation saisi à la main (le temps en plus), en minutes. */
export const extraTimeMinutesSchema = z.number().int().positive();

/**
 * Champs du tiers temps d'une évaluation, à l'ajout : compris dans la durée par défaut, durée
 * calculée tant que rien n'est saisi (voir `tiersTemps.ts`).
 */
export const extraTimeCreateFields = {
  isExtraTimeIncluded: z.boolean().default(true),
  extraTimeMinutes: extraTimeMinutesSchema.nullable().default(null),
};

/** Champs du tiers temps à la modification : seuls les champs envoyés changent. */
export const extraTimeUpdateFields = {
  isExtraTimeIncluded: z.boolean().optional(),
  extraTimeMinutes: extraTimeMinutesSchema.nullable().optional(),
};

/**
 * Horaires de l'établissement, communs à l'API et au front (#232) : journées de 08:00 à 19:30,
 * le samedi de 08:00 à 13:00, créneaux de 30 min. Le solveur reprend les mêmes valeurs
 * (`solver/orchestration/grille.py`). La pause déjeuner, elle, se règle par année.
 */
export const OPENING_TIME = '08:00';
export const WEEKDAY_CLOSING_TIME = '19:30';
export const SATURDAY_CLOSING_TIME = '13:00';
/** Pause déjeuner d'une année créée sans la préciser : 1 h libre entre 12:00 et 14:00. */
export const DEFAULT_LUNCH_START_TIME = '12:00';
export const DEFAULT_LUNCH_END_TIME = '14:00';
export const DEFAULT_LUNCH_MINUTES = 60;

/** « 08:30 » -> 510 minutes depuis minuit. */
export const timeOfDayToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
};

/**
 * Capacité horaire d'une semaine pour un public, en minutes : cinq journées d'ouverture moins la
 * pause déjeuner de l'année (du lundi au vendredi), plus le samedi matin, qui n'en a pas.
 * Avec les horaires par défaut et 1 h de pause : 5 × 10 h 30 + 5 h = 57 h 30 (3 450 min).
 */
export const weeklyCapacityMinutes = (lunchMinutes: number): number => {
  const opening = timeOfDayToMinutes(OPENING_TIME);
  const weekday = timeOfDayToMinutes(WEEKDAY_CLOSING_TIME) - opening - lunchMinutes;
  const saturday = timeOfDayToMinutes(SATURDAY_CLOSING_TIME) - opening;
  return 5 * weekday + saturday;
};

/** Texte obligatoire, espaces de début et de fin retirés. */
export const requiredText = (max = 255) => z.string().trim().min(1).max(max);

// Valeurs identiques aux énumérations de la base (voir apps/api/prisma/schema.prisma).

export const roleSchema = z.enum(['ADMIN', 'SUPERVISOR', 'VIEWER']);
export type Role = z.infer<typeof roleSchema>;
export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrateur',
  SUPERVISOR: 'Responsable',
  VIEWER: 'Consultation',
};

export const periodicitySchema = z.enum(['SEMESTER', 'TRIMESTER']);
export type Periodicity = z.infer<typeof periodicitySchema>;

export const courseTypeSchema = z.enum(['CM', 'TD', 'TP', 'SAE']);
export type CourseType = z.infer<typeof courseTypeSchema>;

export const weekdaySchema = z.enum([
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
]);
export type Weekday = z.infer<typeof weekdaySchema>;
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  MONDAY: 'Lundi',
  TUESDAY: 'Mardi',
  WEDNESDAY: 'Mercredi',
  THURSDAY: 'Jeudi',
  FRIDAY: 'Vendredi',
  SATURDAY: 'Samedi',
};

export const availabilityKindSchema = z.enum(['AVAILABLE', 'UNAVAILABLE', 'PREFERRED']);
export type AvailabilityKind = z.infer<typeof availabilityKindSchema>;

export const availabilityNatureSchema = z.enum(['STRICT', 'FLEXIBLE']);
export type AvailabilityNature = z.infer<typeof availabilityNatureSchema>;
export const AVAILABILITY_NATURE_LABELS: Record<AvailabilityNature, string> = {
  STRICT: 'Stricte',
  FLEXIBLE: 'Souhaitée',
};
