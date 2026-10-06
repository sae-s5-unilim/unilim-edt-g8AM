import { CalendarGroup, CalendarWeek, SlotType, CalendarContent } from '@/types/models/calendars';
import { defineStore } from 'pinia';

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

export const useCalendarStore = defineStore('calendar', {
    state: () => ({
        showingAddCalendarPopup: false as boolean,
        addCalendarPopupData: null as AddCalendarPopupData | null,
        showingEditCalendarPopup: false as boolean,
        editCalendarPopupData: null as EditCalendarPopupData | null,
        showingAddSlotPopup: false as boolean,
        addSlotPopupData: null as AddSlotPopupData | null,
    }),
    
    actions: {
        showAddCalendarPopup(data: AddCalendarPopupData) {
            this.addCalendarPopupData = data;
            this.showingAddCalendarPopup = true;
        },
        
        hideAddCalendarPopup() {
            this.showingAddCalendarPopup = false;
            this.addCalendarPopupData = null;
        },

        showEditCalendarPopup(data: EditCalendarPopupData) {
            this.editCalendarPopupData = data;
            this.showingEditCalendarPopup = true;
        },

        hideEditCalendarPopup() {
            this.showingEditCalendarPopup = false;
            this.editCalendarPopupData = null;
        },

        showAddSlotPopup(data: AddSlotPopupData) {
            this.addSlotPopupData = data;
            this.showingAddSlotPopup = true;
        },

        hideAddSlotPopup() {
            this.showingAddSlotPopup = false;
            this.addSlotPopupData = null;
        }
    }
});
