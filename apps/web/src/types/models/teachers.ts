import type { AvailabilityKind, AvailabilityNature } from '@unilim-edt/shared';
import { Item } from '@/types/models/utils';
import { Teaching } from '@/types/models/teachings';

/**
 * @interface TeacherAvailability
 *
 */
export type TeacherAvailability = Item & {
  teacher_id: number;
  week_id: number | null;
  week_ids?: number[];
  day_id_enum: '0' | '1' | '2' | '3' | '4' | '5'; // 0=Lundi, 1=Mardi, ..., 5=Samedi
  available_from: string; // Format HH:MM
  available_to: string; // Format HH:MM
  is_recurring?: boolean;
  kind?: AvailabilityKind;
  nature?: AvailabilityNature;
  series_id?: string | null;
};

export type TeacherAvailabilityInput = {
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

export type TeacherStatus = 'RESEARCHER' | 'CONTRACTOR' | 'STAFF' | 'OTHER';

/**
 * @interface Teacher
 */
// TODO: Rework the Teacher interface (acronym should be removed for example)
export type Teacher = Item & {
  acronym: string;
  /** Trigramme, sous le nom utilisé par les grilles d'emploi du temps. */
  code?: string;
  firstname: string;
  lastname: string;
  status?: TeacherStatus | null;

  user: User;
  teachings?: Teaching[];
  availabilities?: TeacherAvailability[];
};

export type TeacherInput = {
  user: User;
  status?: TeacherStatus | null;
  availabilities?: TeacherAvailabilityInput[];
};

export type TeacherUpdateInput = TeacherInput & {
  id: number;
};

// TODO: Rework this type.
export type User = Item & {
  acronym: string;
  username: string;
  firstname: string;
  lastname: string;
  email: string;
  roleId: number;
};
