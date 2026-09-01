<script setup lang="ts">
import { ref, onMounted, watch } from "vue";
import axios from "axios";
import AdminLayout from "@/Layouts/AdminLayout.vue";
import TeachersListManager from "@/Features/ListManager/TeachersListManager.vue";
import CalendarTable from "@/Calendar/CalendarTable.vue";
import { useCalendarStore } from "@/stores/calendar";
import AddCalendarPopup from "@/Features/Popup/Calendar/AddCalendarPopup.vue";

const teachers = ref([]);
const selectedTeacherIds = ref<number[]>([]);

onMounted(async () => {
    try {
        const teachersResponse = await axios.get("/api/teachers/1");
        teachers.value = teachersResponse.data
            .map((teacher: any) => ({
                id: teacher.id,
                name: `${teacher.firstname} ${teacher.lastname}`,
            }));
    } catch (error) {
        console.error("Erreur lors de la récupération des enseignants:", error);
    }
});
</script>

<template>
    <AdminLayout>
        <div class="h-full w-full flex gap-4">
            <TeachersListManager
                :teachers="teachers"
                v-model:selectedTeacherIds="selectedTeacherIds"
                class="w-1/4 calendar-teachers"
                style="max-width: 300px;"
            />
            <div class="flex-1">
                <CalendarTable />
                <!-- <AddCalendarPopup
                    v-if="calendarStore.showingAddCalendarPopup"
                    v-model:show="calendarStore.showingAddCalendarPopup"
                    v-bind="calendarStore.addCalendarPopupData"
                    @close="calendarStore.hideAddCalendarPopup"
                />
                <AddCalendarPopup /> -->
            </div>
        </div>
    </AdminLayout>
</template>

<style scoped>
:deep(.calendar-teachers .selectionnable-button-editable > .icon-button:last-child) {
    display: none;
}
</style>
