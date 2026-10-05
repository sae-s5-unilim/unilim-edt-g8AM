<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useTeacherService } from '@/services/teacherService';
import type { Teacher } from '@/types/models/teachers';
import AdminLayout from '@/layouts/AdminLayout.vue';
import TeachersListManager from '@/features/teachers/TeacherSelectionList.vue';
import CalendarTable from '@/features/calendar/CalendarTable.vue';
//import { useAuthStore } from '@/stores/authStore';

//const auth = useAuthStore();

const teachers = ref<Teacher[]>([]);
const selectedTeacherIds = ref<number[]>([]);
const showTeachers = ref(typeof window !== 'undefined' ? window.innerWidth >= 1280 : true);

function toggleTeachers() {
  showTeachers.value = !showTeachers.value;
}

onMounted(async () => {
  try {
    // TODO(axe Front) : année n° 1 écrite en dur depuis l'ancienne application ; utiliser l'année sélectionnée.
    teachers.value = await useTeacherService().getTeachers(1);
  } catch (error) {
    console.error('Erreur lors de la récupération des enseignants:', error);
  }
});
</script>

<template>
  <AdminLayout>
    <div class="h-full w-full flex gap-4">
      <TeachersListManager
        v-model:selected-teacher-ids="selectedTeacherIds"
        :teachers="teachers"
        class="w-1/4 calendar-teachers"
        style="max-width: 300px"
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
