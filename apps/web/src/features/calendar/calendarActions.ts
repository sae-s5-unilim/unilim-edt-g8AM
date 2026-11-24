import type { InjectionKey } from 'vue';
import type {
  CalendarContent,
  CalendarGroup,
  CalendarWeek,
  SlotType,
} from '@/types/models/calendars';

/** Case dans laquelle un créneau est copié. */
export interface CopyTarget {
  type: SlotType;
  groupData: CalendarGroup;
  weekData: CalendarWeek;
}

/**
 * Actions du calendrier qui ont besoin de l'enseignement affiché : `CalendarTable` les fournit, les
 * cases et le menu les appellent sans connaître l'enseignement.
 */
export interface CalendarActions {
  copySlot: (content: CalendarContent, target: CopyTarget) => Promise<void>;
}

export const calendarActionsKey: InjectionKey<CalendarActions> = Symbol('calendarActions');
