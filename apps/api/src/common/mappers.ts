import type { Availability, HourVolume, ServiceAdjustment, TimeOfDay } from '@unilim-edt/shared';
import type { Prisma } from '../generated/prisma/client';

/**
 * Colonne `time` -> « HH:MM ». Prisma représente une heure seule par une date du
 * 1er janvier 1970 en UTC.
 */
export const toTimeOfDay = (value: Date): TimeOfDay => value.toISOString().slice(11, 16);

/** « HH:MM » -> valeur d'une colonne `time`. */
export const fromTimeOfDay = (value: TimeOfDay): Date => new Date(`1970-01-01T${value}:00.000Z`);

/** Décimal de la base (volumes horaires) -> nombre JSON. */
export const toNumber = (value: Prisma.Decimal): number => value.toNumber();

/** Champs lus pour un ajustement d'heures dues, avec les noms de son auteur et de qui l'a supprimé. */
export const SERVICE_ADJUSTMENT_SELECT = {
  id: true,
  teacherId: true,
  hours: true,
  comment: true,
  createdAt: true,
  deletedAt: true,
  deletionComment: true,
  author: { select: { firstName: true, lastName: true } },
  deletedBy: { select: { firstName: true, lastName: true } },
} as const;

type PersonName = { firstName: string; lastName: string } | null;
const fullName = (person: PersonName): string | null =>
  person === null ? null : `${person.firstName} ${person.lastName}`;

export function toServiceAdjustment(row: {
  id: number;
  teacherId: number;
  hours: Prisma.Decimal;
  comment: string;
  createdAt: Date;
  deletedAt: Date | null;
  deletionComment: string | null;
  author: PersonName;
  deletedBy: PersonName;
}): ServiceAdjustment {
  return {
    id: row.id,
    teacherId: row.teacherId,
    hours: row.hours.toNumber(),
    comment: row.comment,
    author: fullName(row.author),
    createdAt: row.createdAt.toISOString(),
    deletedAt: row.deletedAt === null ? null : row.deletedAt.toISOString(),
    deletedBy: fullName(row.deletedBy),
    deletionComment: row.deletionComment,
  };
}

export const toHourVolume = (
  initial: Prisma.Decimal,
  continued: Prisma.Decimal | null,
): HourVolume => ({
  initial: initial.toNumber(),
  continued: continued === null ? null : continued.toNumber(),
});

export function toAvailability(row: {
  id: number;
  weekId: number | null;
  recurrent?: boolean;
  seriesId?: string | null;
  kind: Availability['kind'];
  nature: Availability['nature'];
  weekday: Availability['weekday'];
  startTime: Date;
  endTime: Date;
  reason?: string | null;
}): Availability {
  return {
    id: row.id,
    weekId: row.weekId,
    recurrent: Boolean(row.recurrent) || row.weekId === null,
    seriesId: row.seriesId ?? null,
    kind: row.kind,
    nature: row.nature,
    weekday: row.weekday,
    startTime: toTimeOfDay(row.startTime),
    endTime: toTimeOfDay(row.endTime),
    reason: row.reason ?? null,
  };
}

/** Motif à enregistrer : un motif vide ou fait d'espaces n'est pas un motif. */
export const normalizeReason = (reason: string | null | undefined): string | null =>
  reason?.trim() ? reason.trim() : null;
