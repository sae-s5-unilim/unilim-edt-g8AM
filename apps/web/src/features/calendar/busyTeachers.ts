/**
 * Enseignants déjà occupés à l'horaire d'un cours placé : on ne peut pas les lui assigner (#329).
 * L'API les refuse aussi (« … a déjà un cours à ce moment »), mais l'écran le dit avant l'envoi.
 */

import type { RoomBusyStatus } from '@unilim-edt/shared';

/** Parmi les enseignants choisis, ceux qui sont occupés à cet horaire. */
export function busySelectedIds(
  selectedIds: readonly number[],
  busyIds: readonly number[],
): number[] {
  const busy = new Set(busyIds);
  return selectedIds.filter((id) => busy.has(id));
}

/**
 * Heure de fin d'un cours, pour interroger les enseignants et salles occupés : « 08:00 » + 2 h ->
 * « 10:00 ». La durée du formulaire est en heures (1.5 pour 1 h 30) ; l'additionner telle quelle à
 * des minutes donnait un créneau de 2 minutes, donc presque personne n'apparaissait occupé.
 */
export function endTimeFor(start: string, durationHours: number): string {
  const [hours, minutes] = start.split(':').map(Number);
  const total = Math.min(
    (hours ?? 0) * 60 + (minutes ?? 0) + Math.round(durationHours * 60),
    23 * 60 + 59,
  );
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Le message affiché quand on essaie d'enregistrer avec un enseignant occupé. */
export function busyTeachersMessage(names: readonly string[]): string {
  if (names.length === 0) return '';
  const list = names.join(', ');
  return names.length === 1
    ? `${list} est occupé à ce moment : retirez cet enseignant ou choisissez-en un autre.`
    : `${list} sont occupés à ce moment : retirez ces enseignants ou choisissez-en d'autres.`;
}

/** Le message affiché quand on essaie d'enregistrer avec une salle occupée ou indisponible. */
export function busyRoomsMessage(names: readonly string[]): string {
  if (names.length === 0) return '';
  const list = names.join(', ');
  return names.length === 1
    ? `${list} est occupée ou indisponible à ce moment : retirez cette salle ou choisissez-en une autre.`
    : `${list} sont occupées ou indisponibles à ce moment : retirez ces salles ou choisissez-en d'autres.`;
}

/**
 * Ce que la liste des salles écrit entre parenthèses pour une salle grisée : la vraie cause, avec
 * son détail quand on le connaît. Occupée par un groupe (« Occupée : G1 »), ou indisponible avec son
 * motif (« Indisponible : travaux »). Sans détail, on garde le statut seul ; sans statut du tout
 * (réponse plus ancienne), « Occupée ».
 */
export function roomBusyLabel(status: RoomBusyStatus | undefined): string {
  if (!status) return 'Occupée';
  const base = status.kind === 'UNAVAILABLE' ? 'Indisponible' : 'Occupée';
  return status.detail ? `${base} : ${status.detail}` : base;
}

/** Les salles choisies et grisées, séparées selon leur cause, pour les avertissements. */
export function splitBusyRooms(
  selectedIds: readonly number[],
  statuses: readonly RoomBusyStatus[],
  nameOf: (roomId: number) => string,
): { occupied: string[]; unavailable: string[] } {
  const result: { occupied: string[]; unavailable: string[] } = { occupied: [], unavailable: [] };
  for (const status of statuses) {
    if (!selectedIds.includes(status.roomId)) continue;
    result[status.kind === 'UNAVAILABLE' ? 'unavailable' : 'occupied'].push(nameOf(status.roomId));
  }
  return result;
}
