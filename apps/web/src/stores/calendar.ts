import { CalendarGroup, CalendarWeek, SlotType, CalendarContent } from '@/types/models/calendars';
import { defineStore } from 'pinia';

import { ref } from 'vue';

interface AddCalendarPopupData {
  teacherIds: number[];
  type: SlotType;
  groupData: CalendarGroup;
  weekData: CalendarWeek;
  /** Heures déjà saisies dans la bulle d'ajout rapide, reprises par la fenêtre complète. */
  hours?: string;
}

/** Case visée par un clic ou un clic droit, avec le point où ouvrir la bulle ou le menu. */
interface CellPointData {
  x: number;
  y: number;
  type: SlotType;
  groupData: CalendarGroup;
  weekData: CalendarWeek;
}

interface ContextMenuData extends CellPointData {
  /** Absent : menu d'une case vide ; présent : menu de ce créneau. */
  slot?: CalendarContent;
}

/** Créneau en cours de glisser-déposer : sert à repérer les cases qui peuvent le recevoir. */
interface DraggedSlot {
  type: SlotType;
  content: CalendarContent;
}

interface EditCalendarPopupData {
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

  /** Enseignant choisi dans la barre : proposé d'office à chaque ajout de créneau. */
  const activeTeacherId = ref<number | null>(null);
  const quickAddData = ref<CellPointData | null>(null);
  const contextMenuData = ref<ContextMenuData | null>(null);
  const draggedSlot = ref<DraggedSlot | null>(null);

  // Actions
  const setActiveTeacher = (teacherId: number | null) => {
    activeTeacherId.value = teacherId;
  };

  const showQuickAdd = (data: CellPointData) => {
    contextMenuData.value = null;
    quickAddData.value = data;
  };

  const hideQuickAdd = () => {
    quickAddData.value = null;
  };

  const showContextMenu = (data: ContextMenuData) => {
    quickAddData.value = null;
    contextMenuData.value = data;
  };

  const hideContextMenu = () => {
    contextMenuData.value = null;
  };

  const startSlotDrag = (data: DraggedSlot) => {
    quickAddData.value = null;
    contextMenuData.value = null;
    draggedSlot.value = data;
  };

  const endSlotDrag = () => {
    draggedSlot.value = null;
  };

  const showAddCalendarPopup = (data: AddCalendarPopupData) => {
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
    activeTeacherId,
    setActiveTeacher,
    quickAddData,
    contextMenuData,
    draggedSlot,
    showQuickAdd,
    hideQuickAdd,
    showContextMenu,
    hideContextMenu,
    startSlotDrag,
    endSlotDrag,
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
