import { CalendarGroup, CalendarWeek, SlotType, CalendarContent } from '@/types/models/calendars';
import { defineStore } from 'pinia';
import { pushRecentTeachers } from '@/features/calendar/teacherPicker';

import { ref } from 'vue';

interface AddCalendarPopupData {
  teacherIds: number[];
  type: SlotType;
  groupData: CalendarGroup;
  weekData: CalendarWeek;
}

/** Case visée par un clic droit, avec le point où ouvrir le menu. */
interface ContextMenuData {
  x: number;
  y: number;
  type: SlotType;
  groupData: CalendarGroup;
  weekData: CalendarWeek;
  /** Absent : menu d'une case vide ; présent : menu de ce créneau. */
  slot?: CalendarContent;
}

/** Créneau en cours de glisser-déposer : sert à repérer les cases qui peuvent le recevoir. */
interface DraggedSlot {
  type: SlotType;
  content: CalendarContent;
}

export interface EditCalendarPopupData {
  slot: CalendarContent;
  groupData: CalendarGroup;
  weekData: CalendarWeek;
}

interface AddSlotPopupData {
  weekId: number;
  promotionId: number;
  groupId?: number;
  subgroupId?: number;
  yearId: number;
}

export const useCalendarStore = defineStore('calendar', () => {
  // State
  const showingAddCalendarPopup = ref(false);
  const addCalendarPopupData = ref<AddCalendarPopupData | null>(null);

  const showingEditCalendarPopup = ref(false);
  const editCalendarPopupData = ref<EditCalendarPopupData | null>(null);

  const showingAddSlotPopup = ref(false);
  const addSlotPopupData = ref<AddSlotPopupData | null>(null);

  const contextMenuData = ref<ContextMenuData | null>(null);
  const draggedSlot = ref<DraggedSlot | null>(null);
  /** Derniers enseignants choisis à l'ajout d'un créneau, proposés en pastilles. */
  const recentTeacherIds = ref<number[]>([]);

  // Actions
  const showContextMenu = (data: ContextMenuData) => {
    contextMenuData.value = data;
  };

  const hideContextMenu = () => {
    contextMenuData.value = null;
  };

  const startSlotDrag = (data: DraggedSlot) => {
    contextMenuData.value = null;
    draggedSlot.value = data;
  };

  const endSlotDrag = () => {
    draggedSlot.value = null;
  };

  const rememberTeachers = (teacherIds: number[]) => {
    recentTeacherIds.value = pushRecentTeachers(recentTeacherIds.value, teacherIds);
  };

  const showAddCalendarPopup = (data: AddCalendarPopupData) => {
    contextMenuData.value = null;
    addCalendarPopupData.value = data;
    showingAddCalendarPopup.value = true;
  };

  const hideAddCalendarPopup = () => {
    showingAddCalendarPopup.value = false;
    addCalendarPopupData.value = null;
  };

  const showEditCalendarPopup = (data: EditCalendarPopupData) => {
    editCalendarPopupData.value = data;
    showingEditCalendarPopup.value = true;
  };

  const hideEditCalendarPopup = () => {
    showingEditCalendarPopup.value = false;
    editCalendarPopupData.value = null;
  };

  const showAddSlotPopup = (data: AddSlotPopupData) => {
    addSlotPopupData.value = data;
    showingAddSlotPopup.value = true;
  };

  const hideAddSlotPopup = () => {
    showingAddSlotPopup.value = false;
    addSlotPopupData.value = null;
  };

  return {
    contextMenuData,
    draggedSlot,
    recentTeacherIds,
    showContextMenu,
    hideContextMenu,
    startSlotDrag,
    endSlotDrag,
    rememberTeachers,
    showingAddCalendarPopup,
    addCalendarPopupData,
    showingEditCalendarPopup,
    editCalendarPopupData,
    showingAddSlotPopup,
    addSlotPopupData,
    showAddCalendarPopup,
    hideAddCalendarPopup,
    showEditCalendarPopup,
    hideEditCalendarPopup,
    showAddSlotPopup,
    hideAddSlotPopup,
  };
});
