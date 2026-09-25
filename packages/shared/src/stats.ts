/**
 * Contrat de l'API pour les statistiques d'une année et l'export des heures dues.
 *
 * Tout se compte à partir des cours placés : un créneau prévisionnel pas encore posé dans la
 * grille ne compte pas. Les durées sont rendues en heures, arrondies au dixième.
 */
import { z } from 'zod';
import { courseTypeSchema, queryIdSchema, type CourseType, type Weekday } from './common.js';

/** Une ligne de statistique : « R52 : 12,5 h ». */
export interface StatLine {
  label: string;
  totalHours: number;
}

export interface YearStats {
  /** Les dix salles les plus occupées. */
  rooms: StatLine[];
  /** Les dix enseignants les plus chargés. */
  teachers: StatLine[];
  courseTypes: StatLine[];
  /** Répartition sur la semaine, du lundi au samedi. */
  weekdays: StatLine[];
  promotions: StatLine[];
  /** Deux lignes : « Cours » et « Évaluation ». */
  evaluations: StatLine[];
}

/**
 * Les listes d'identifiants arrivent soit une par une (`?weekIds=1&weekIds=2`), soit seules
 * (`?weekIds=1`). Les deux formes donnent un tableau.
 */
export const queryIdListSchema = z
  .union([queryIdSchema, z.array(queryIdSchema)])
  .transform((value) => (Array.isArray(value) ? value : [value]));

/** `GET /api/years/:yearId/stats?weekIds=1&weekIds=2&promotionId=3` */
export const yearStatsQuerySchema = z.object({
  weekIds: queryIdListSchema.optional(),
  promotionId: queryIdSchema.optional(),
});
export type YearStatsQuery = z.infer<typeof yearStatsQuerySchema>;

/** `GET /api/years/:yearId/teacher-hours?weekIds=1&weekIds=2` */
export const teacherHoursQuerySchema = z.object({
  weekIds: queryIdListSchema,
});
export type TeacherHoursQuery = z.infer<typeof teacherHoursQuerySchema>;

/** Une ligne de l'export des heures dues : un cours placé, vu du côté de l'enseignant. */
export interface TeacherHoursRow {
  teacherId: number;
  acronym: string;
  firstName: string;
  lastName: string;
  weekId: number;
  weekNumber: number;
  weekName: string;
  teachingId: number;
  teachingTitle: string;
  apogeeCode: string;
  courseType: CourseType;
  weekday: Weekday | null;
  durationMinutes: number;
}

/** Heures faites par un enseignant sur une année, par type de cours. */
export interface TeacherService {
  teacherId: number;
  acronym: string;
  firstName: string;
  lastName: string;
  hours: { courseType: CourseType; totalHours: number }[];
  totalHours: number;
}

export const courseTypeOrder = courseTypeSchema.options;
