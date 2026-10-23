/**
 * Contrat de l'API pour la page Service : le service de chaque enseignant d'une année, par
 * ressource et par semaine (#384).
 *
 * Seuls les cours **placés** comptent (un cours en zone d'attente n'a pas de jour). Un cours
 * avec plusieurs enseignants compte en entier pour chacun d'eux. Les heures sont arrondies au
 * dixième.
 */
import { z } from 'zod';
import { queryIdSchema, type CourseType } from './common.js';
import type { TeacherStatus } from './referentials.js';

/**
 * Coefficients d'équivalence TD. Provisoires : ce sont ceux de l'export CSV des heures dues
 * (`apps/web/src/pages/statsExport.ts`), en attendant la décision de #383.
 */
export const SERVICE_EQUIVALENCE: Record<CourseType, number> = {
  CM: 1.5,
  TD: 1,
  TP: 2 / 3,
  SAE: 2 / 3,
};

/**
 * Service dû par statut, en heures équivalent TD. Provisoire en attendant #383 : 192 h pour un
 * enseignant-chercheur et 384 h pour un enseignant du second degré (services statutaires
 * nationaux). Un vacataire ou un statut inconnu n'a pas de service dû (`null`).
 */
export const SERVICE_DUE_BY_STATUS: Record<TeacherStatus, number | null> = {
  RESEARCHER: 192,
  STAFF: 384,
  CONTRACTOR: null,
  OTHER: null,
};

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
  otherTeacherIds: number[];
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
  status: TeacherStatus | null;
  /** Service dû en heures équivalent TD ; `null` s'il n'y en a pas (vacataire, statut inconnu). */
  dueHours: number | null;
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
  equivalence: Record<CourseType, number>;
  /** Toutes les semaines de l'année, pour afficher aussi celles sans cours. */
  weeks: { weekId: number; weekNumber: number; weekName: string }[];
  teachers: TeacherYearService[];
}
