import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  LOCK_WITHOUT_PLACEMENT_MESSAGE,
  POSTPONED_COPY_MESSAGE,
  POSTPONED_REFERENCE_MESSAGE,
  type TimeOfDay,
  type UpdateTimetableEntry,
} from '@unilim-edt/shared';
import { fromTimeOfDay, toTimeOfDay } from '../../common/mappers';
import type { Prisma } from '../../generated/prisma/client';
import type { Weekday } from '../../generated/prisma/enums';
import type { ResolvedAudience } from './timetable-audience.service';

/**
 * Règles d'une modification de cours placé (`PATCH /timetable-entries/:id`) qui ne dépendent que
 * du cours enregistré et du corps envoyé : report, verrou, ce qui oblige à revérifier le
 * placement, et les colonnes à écrire.
 */

/** Ce qu'il faut savoir du cours enregistré. */
export interface ExistingEntry {
  postponedToId: number | null;
  postponedFrom: { id: number } | null;
  weekday: Weekday | null;
  startTime: Date | null;
  groupId: number | null;
  subgroupId: number | null;
  durationMinutes: number;
  isNeutralized: boolean;
  isEvaluation: boolean;
  isExtraTimeIncluded: boolean;
  extraTimeMinutes: number | null;
  isAutonomous: boolean;
  isReplaced: boolean;
  teachers: { teacherId: number }[];
}

/**
 * Une copie reportée garde les informations de son original : public, enseignants, durée et
 * nature du cours. Renvoie vrai si la modification en change une (renvoyer la valeur actuelle,
 * comme le fait l'écran de modification, n'est pas un changement).
 */
export function changesPostponedCopyIdentity(
  existing: ExistingEntry,
  input: UpdateTimetableEntry,
): boolean {
  const differs = <T>(sent: T | undefined, current: T) => sent !== undefined && sent !== current;
  const sentTeachers = input.teacherIds === undefined ? null : [...new Set(input.teacherIds)];
  const currentTeachers = new Set(existing.teachers.map(({ teacherId }) => teacherId));
  return (
    differs(input.durationMinutes, existing.durationMinutes) ||
    differs(input.isNeutralized, existing.isNeutralized) ||
    differs(input.isEvaluation, existing.isEvaluation) ||
    differs(input.isExtraTimeIncluded, existing.isExtraTimeIncluded) ||
    differs(input.extraTimeMinutes, existing.extraTimeMinutes) ||
    differs(input.isAutonomous, existing.isAutonomous) ||
    differs(input.isReplaced, existing.isReplaced) ||
    ('groupId' in input && (input.groupId ?? null) !== existing.groupId) ||
    ('subgroupId' in input && (input.subgroupId ?? null) !== existing.subgroupId) ||
    (sentTeachers !== null &&
      (sentTeachers.length !== currentTeachers.size ||
        sentTeachers.some((id) => !currentTeachers.has(id))))
  );
}

/**
 * Une référence reportée est gelée tant que sa copie existe ; une copie ne change que de
 * placement et de salles.
 */
export function assertPostponementAllows(existing: ExistingEntry, input: UpdateTimetableEntry) {
  if (existing.postponedToId) {
    throw new ConflictException(POSTPONED_REFERENCE_MESSAGE);
  }
  if (existing.postponedFrom && changesPostponedCopyIdentity(existing, input)) {
    throw new ConflictException(POSTPONED_COPY_MESSAGE);
  }
}

/** Jour et heure du cours après la modification : ceux envoyés, sinon ceux enregistrés. */
export function targetPlacement(
  existing: ExistingEntry,
  input: UpdateTimetableEntry,
): { weekday: Weekday | null | undefined; startTime: TimeOfDay | null | undefined } {
  const weekday = 'weekday' in input ? input.weekday : existing.weekday;
  if ('startTime' in input) {
    return { weekday, startTime: input.startTime };
  }
  return { weekday, startTime: existing.startTime ? toTimeOfDay(existing.startTime) : null };
}

/** Un cours verrouillé doit être posé dans la grille. */
export function assertLockable(input: UpdateTimetableEntry, isPlaced: boolean): void {
  if (input.isLocked === true && !isPlaced) {
    throw new BadRequestException(LOCK_WITHOUT_PLACEMENT_MESSAGE);
  }
}

/** La modification change-t-elle le public du cours ? */
export const changesAudience = (input: UpdateTimetableEntry): boolean =>
  'groupId' in input || 'subgroupId' in input;

/**
 * Seul un changement qui touche au placement le revérifie : cocher « évaluation » sur un cours
 * déjà posé ne doit pas être refusé (#304). Un autre public peut avoir cours au même moment : il
 * compte comme un changement de placement.
 */
export function changesPlacement(input: UpdateTimetableEntry): boolean {
  return (
    changesAudience(input) ||
    'weekday' in input ||
    'startTime' in input ||
    input.durationMinutes !== undefined ||
    input.teacherIds !== undefined ||
    input.roomIds !== undefined ||
    // Cocher « Évaluation » ou ajouter le tiers temps étend le créneau occupé : ça peut, à lui
    // seul, rendre un placement déjà posé impossible.
    input.isEvaluation !== undefined ||
    input.isExtraTimeIncluded !== undefined ||
    input.extraTimeMinutes !== undefined
  );
}

/** Indicateurs envoyés, et eux seuls. */
function flagChanges(input: UpdateTimetableEntry): Prisma.TimetableEntryUpdateInput {
  return {
    ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
    ...(input.isNeutralized !== undefined ? { isNeutralized: input.isNeutralized } : {}),
    ...(input.isEvaluation !== undefined ? { isEvaluation: input.isEvaluation } : {}),
    ...(input.isExtraTimeIncluded !== undefined
      ? { isExtraTimeIncluded: input.isExtraTimeIncluded }
      : {}),
    ...(input.extraTimeMinutes !== undefined ? { extraTimeMinutes: input.extraTimeMinutes } : {}),
    ...(input.isAutonomous !== undefined ? { isAutonomous: input.isAutonomous } : {}),
    ...(input.isLocked !== undefined ? { isLocked: input.isLocked } : {}),
  };
}

/** Jour et heure envoyés, et ce qu'ils entraînent sur le verrou et le motif de refus. */
function placementChanges(
  input: UpdateTimetableEntry,
  isPlaced: boolean,
): Prisma.TimetableEntryUpdateInput {
  const data: Prisma.TimetableEntryUpdateInput = {};
  if ('weekday' in input) {
    data.weekday = input.weekday ?? null;
  }
  if ('startTime' in input) {
    data.startTime = input.startTime == null ? null : fromTimeOfDay(input.startTime);
  }
  if (!isPlaced) {
    // Un cours remis en attente n'a plus d'emplacement à figer : il perd son verrou.
    data.isLocked = false;
  } else if ('weekday' in input) {
    // Un cours qu'on pose dans la grille n'a plus de motif de refus de la génération.
    data.unplacedReason = null;
  }
  return data;
}

/** Public, salles et enseignants envoyés : ils remplacent ceux du cours. */
function linkChanges(
  input: UpdateTimetableEntry,
  newAudience: ResolvedAudience | undefined,
): Prisma.TimetableEntryUpdateInput {
  const data: Prisma.TimetableEntryUpdateInput = {};
  if (newAudience) {
    data.group = newAudience.groupId
      ? { connect: { id: newAudience.groupId } }
      : { disconnect: true };
    data.subgroup = newAudience.subgroupId
      ? { connect: { id: newAudience.subgroupId } }
      : { disconnect: true };
  }
  if (input.roomIds !== undefined) {
    data.rooms = { deleteMany: {}, create: input.roomIds.map((roomId) => ({ roomId })) };
  }
  if (input.teacherIds !== undefined) {
    data.teachers = {
      deleteMany: {},
      create: input.teacherIds.map((teacherId) => ({ teacherId })),
    };
  }
  return data;
}

/** Colonnes à écrire pour une modification déjà jugée recevable. */
export function entryUpdateData(
  input: UpdateTimetableEntry,
  isPlaced: boolean,
  newAudience: ResolvedAudience | undefined,
): Prisma.TimetableEntryUpdateInput {
  return {
    ...flagChanges(input),
    ...placementChanges(input, isPlaced),
    ...(input.isReplaced !== undefined ? { isReplaced: input.isReplaced } : {}),
    ...linkChanges(input, newAudience),
  };
}
