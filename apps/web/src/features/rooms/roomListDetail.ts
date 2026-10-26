import type { Room } from '@/types/models/rooms';

const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Ligne sous le nom dans la liste (maquette, #404) : « 30 places · 14 postes ». */
export function roomListDetail(room: Pick<Room, 'seat_capacity' | 'computer_capacity'>): string {
  const parts = [plural(room.seat_capacity, 'place')];
  if (room.computer_capacity > 0) parts.push(plural(room.computer_capacity, 'poste'));
  return parts.join(' · ');
}
