import { Room } from '@/types/models/rooms';
import { Teacher } from '@/types/models/teachers';
import { Teaching } from '@/types/models/teachings';
import type { Group, Subgroup, Promotion } from '@/types/models/groups';
import type { TimetablePostponement } from '@unilim-edt/shared';

export type EdtEventType = 'CM' | 'TD' | 'TP' | 'SAE' | (string & {});

export interface EdtEvent {
  id: number;
  week_id: number;
  /** Créneau prévisionnel d'origine, vide pour un cours ajouté à la main. */
  slot_id?: number | null;
  promotion_id: number;
  day_id: number;
  start_time?: string;
  duration: number;
  group_id?: number;
  subgroup_id?: number;
  teaching_id?: number;
  is_neutralized?: boolean;
  is_evaluation?: boolean;
  is_autonomous?: boolean;
  is_locked?: boolean;
  unplaced_reason?: string | null;
  /** Report vers une autre semaine : référence gelée (REFERENCE) ou copie (COPY). */
  postponement?: TimetablePostponement | null;
  is_replaced?: boolean;
  type?: EdtEventType;
  rooms: Room[];
  teachers: Teacher[];
  teaching?: Teaching;
  group?: Group;
  subgroup?: Subgroup;
  promotion?: Promotion;
  created_at: string;
  updated_at: string;
  // Propriétés transformées pour compatibilité
  code?: string;
  cible?: string[];
  prof?: string[];
  jour?: string;
  debut?: string;
  fin?: string;
  salle?: string;
}

export interface EdtGroupItem {
  name: string;
  id: number;
  type: 'group' | 'subgroup';
}

export interface EdtYearGroups {
  id: number;
  label: string;
  groups: EdtGroupItem[];
}
