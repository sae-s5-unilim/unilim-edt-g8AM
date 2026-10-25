import type { AvailabilityKind, AvailabilityNature } from '@unilim-edt/shared';
import { Item } from '@/types/models/utils';

export type RoomAvailability = Item & {
  room_id: number;
  week_id: number | null;
  week_ids?: number[];
  day_id_enum: '0' | '1' | '2' | '3' | '4' | '5';
  available_from: string;
  available_to: string;
  is_recurring?: boolean;
  kind?: AvailabilityKind;
  nature?: AvailabilityNature;
  series_id?: string | null;
};

export type RoomAvailabilityInput = {
  id?: number;
  week_id: number | null;
  week_ids?: number[];
  day_id_enum: '0' | '1' | '2' | '3' | '4' | '5';
  available_from: string;
  available_to: string;
  is_recurring?: boolean;
  kind?: AvailabilityKind;
  nature?: AvailabilityNature;
  series_id?: string | null;
};

export type Room = Item & {
  name: string;
  seat_capacity: number;
  computer_capacity: number;
  exam_capacity: number;
  availabilities?: RoomAvailability[];
};

export type RoomInput = {
  name: string;
  seat_capacity: number;
  computer_capacity: number;
  exam_capacity: number;
  availabilities?: RoomAvailabilityInput[];
};

export type RoomUpdateInput = RoomInput & {
  id: number;
};
