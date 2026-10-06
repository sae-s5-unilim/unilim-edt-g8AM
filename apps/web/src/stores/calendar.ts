import { CalendarGroup, CalendarWeek, SlotType, CalendarContent } from '@/types/models/calendars';
import { defineStore } from 'pinia';

import { ref } from 'vue';

interface AddCalendarPopupData {
  teacherIds: number[];
  type: SlotType;
  groupData: CalendarGroup;
  weekData: CalendarWeek;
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

  // Actions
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
