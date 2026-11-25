/**
 * Contrat de l'API pour la page Service : le service de chaque enseignant d'une année, par
 * ressource et par semaine.
 *
 * Seuls les cours **placés** comptent (un cours en zone d'attente n'a pas de jour). Un cours
 * avec plusieurs enseignants compte en entier pour chacun d'eux. Les heures sont arrondies au
 * dixième.
 */
import { z } from 'zod';
import { queryIdSchema, type CourseType } from './common.js';
import type { TeacherCategoryRef } from './referentials.js';

/**
 * Coefficients d'équivalence TD, règle de l'IUT validée par l'équipe. L'export CSV des
 * heures dues (`apps/web/src/pages/statsExport.ts`) utilise les mêmes.
 */
export const SERVICE_EQUIVALENCE: Record<CourseType, number> = {
  CM: 1.5,
  TD: 1,
  TP: 2 / 3,
  SAE: 2 / 3,
};

/**
 * Heures ajoutées (positives) ou retirées (négatives) aux heures dues d'un enseignant pour
 * l'année, chacune avec sa raison. Une suppression garde la ligne, avec son propre commentaire ;
 * seules les lignes non supprimées comptent.
 */
export interface ServiceAdjustment {
  id: number;
  teacherId: number;
  hours: number;
  comment: string;
  /** « Prénom Nom » de l'auteur ; `null` si son compte a été supprimé. */
  author: string | null;
  createdAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
  deletionComment: string | null;
}

/** Heures d'un ajustement : non nulles, de demi-heure en demi-heure. */
const adjustmentHoursSchema = z
  .number()
  .refine((hours) => hours !== 0 && Math.abs(hours) <= 2000 && Number.isInteger(hours * 2), {
    message: 'Indiquez un nombre d’heures non nul, de demi-heure en demi-heure.',
  });

const adjustmentCommentSchema = z
  .string()
  .trim()
  .min(1, 'Le commentaire est obligatoire : il explique la modification.')
  .max(500);

/** `POST /api/teachers/:id/service-adjustments` */
export const createServiceAdjustmentSchema = z.object({
  hours: adjustmentHoursSchema,
  comment: adjustmentCommentSchema,
});
export type CreateServiceAdjustment = z.infer<typeof createServiceAdjustmentSchema>;

/** `DELETE /api/service-adjustments/:id` : la suppression demande aussi sa raison. */
export const deleteServiceAdjustmentSchema = z.object({
  comment: adjustmentCommentSchema,
});
export type DeleteServiceAdjustment = z.infer<typeof deleteServiceAdjustmentSchema>;

/**
 * Heures dues d'un enseignant : celles de sa catégorie, plus ses ajustements non supprimés.
 * `null` quand il n'y en a pas du tout (catégorie sans heures dues ou absente, sans ajustement).
 */
export function dueHoursOf(
  categoryDueHours: number | null,
  adjustments: Pick<ServiceAdjustment, 'hours' | 'deletedAt'>[],
): number | null {
  const active = adjustments.filter((adjustment) => adjustment.deletedAt === null);
  if (categoryDueHours === null && active.length === 0) return null;
  const total = active.reduce((sum, adjustment) => sum + adjustment.hours, categoryDueHours ?? 0);
  return Math.round(total * 10) / 10;
}

/** `GET /api/years/:yearId/service?teachingId=3` */
export const yearServiceQuerySchema = z.object({
  /** Ne garder qu'une ressource : ses heures, et les seuls enseignants qui y interviennent. */
  teachingId: queryIdSchema.optional(),
});
export type YearServiceQuery = z.infer<typeof yearServiceQuerySchema>;

/** Heures placées par type de cours, et leur total en équivalent TD. */
export interface ServiceHours {
  CM: number;
  TD: number;
  TP: number;
  SAE: number;
  total: number;
  equivalentTd: number;
}

export interface ServiceTeacherName {
  teacherId: number;
  acronym: string;
  firstName: string;
  lastName: string;
}

/** Ce qu'un enseignant a fait sur une ressource. */
export interface ServiceTeaching {
  teachingId: number;
  title: string;
  apogeeCode: string;
  /** Promotions des cours placés de la ressource. */
  promotions: string[];
  hours: ServiceHours;
  /**
   * Heures prévues pour l'enseignant (`TeacherTeaching`), par type. `null` = toutes les heures
   * du programme national. Vide si l'enseignant n'est pas rattaché à la ressource.
   */
  planned: { courseType: CourseType; hours: number | null }[];
  /** Les autres enseignants qui ont des cours placés sur cette ressource. */
  otherTeachers: ServiceTeacherName[];
}

/** Ce qu'un enseignant a fait une semaine. */
export interface ServiceWeek {
  weekId: number;
  weekNumber: number;
  weekName: string;
  hours: ServiceHours;
  /** Équivalent TD de la semaine, ressource par ressource. */
  teachings: { teachingId: number; equivalentTd: number }[];
}

export interface TeacherYearService {
  teacherId: number;
  acronym: string;
  firstName: string;
  lastName: string;
  category: TeacherCategoryRef | null;
  /**
   * Service dû en heures équivalent TD : celui de la catégorie plus les ajustements ; `null` s'il
   * n'y en a pas (catégorie sans heures dues ou absente, sans ajustement).
   */
  dueHours: number | null;
  /** Ajustements de l'année, supprimés compris, du plus ancien au plus récent. */
  adjustments: ServiceAdjustment[];
  /** Heures de la réponse : celles de la ressource demandée, sinon tout le service. */
  hours: ServiceHours;
  /** Tout le service en équivalent TD, même quand une ressource est demandée. */
  serviceEquivalentTd: number;
  /** Heures complémentaires (service au-delà du dû) ; `null` sans service dû. */
  extraHours: number | null;
  teachings: ServiceTeaching[];
  /** Les semaines où l'enseignant a des cours placés, dans l'ordre. */
  weeks: ServiceWeek[];
}

export interface YearService {
  yearId: number;
  /** `self` : la réponse ne contient que l'enseignant connecté (rôle lecteur). */
  scope: 'all' | 'self';
  equivalence: Record<CourseType, number>;
  /** Toutes les semaines de l'année, pour afficher aussi celles sans cours. */
  weeks: { weekId: number; weekNumber: number; weekName: string }[];
  teachers: TeacherYearService[];
}
