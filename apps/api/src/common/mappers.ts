import type { Availability, HourVolume, TimeOfDay } from '@unilim-edt/shared';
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
  };
}
