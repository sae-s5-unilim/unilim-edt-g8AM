<script setup lang="ts">
import { ref, onMounted, computed, watch } from "vue";
import { useTeacherService } from "@/services/teacherService";
import type { Teacher } from "@/types/models/teachers";
import AdminLayout from "@/layouts/AdminLayout.vue";
import TeachersListManager from "@/features/teachers/TeacherSelectionList.vue";
import CalendarTable from "@/features/calendar/CalendarTable.vue";
import { useCalendarStore } from "@/stores/calendar";
import AddCalendarPopup from "@/features/calendar/AddCalendarPopup.vue";
import { useAuthStore } from "@/stores/authStore";

const auth = useAuthStore();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

const teachers = ref<Teacher[]>([]);
const selectedTeacherIds = ref<number[]>([]);

onMounted(async () => {
    try {
        // TODO(axe Front) : année n° 1 écrite en dur depuis l'ancienne application ; utiliser l'année sélectionnée.
        teachers.value = await useTeacherService().getTeachers(1);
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
                :has-add="!isReaderOrExtended"
                v-model:selectedTeacherIds="selectedTeacherIds"
                class="w-1/4 calendar-teachers"
                style="max-width: 300px;"
            />
            <div class="flex-1">
                <CalendarTable :readonly="isReaderOrExtended" />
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
