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
