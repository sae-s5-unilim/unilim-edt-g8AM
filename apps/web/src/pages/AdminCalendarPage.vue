<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useTeacherService } from '@/services/teacherService';
import type { Teacher } from '@/types/models/teachers';
import AdminLayout from '@/layouts/AdminLayout.vue';
import TeachersListManager from '@/features/teachers/TeacherSelectionList.vue';
import CalendarTable from '@/features/calendar/CalendarTable.vue';
import { useAuthStore } from '@/stores/authStore';

const auth = useAuthStore();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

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
    <div class="h-full w-full flex flex-col gap-3 min-h-0">
      <!-- Barre d'outils responsive -->
      <div class="flex items-center justify-between gap-2 flex-shrink-0">
        <button
          type="button"
          class="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 shadow-xs transition"
          :title="
            showTeachers ? 'Masquer le volet des enseignants' : 'Afficher le volet des enseignants'
          "
          @click="toggleTeachers"
        >
          <svg class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
            />
          </svg>
          <span>{{ showTeachers ? 'Masquer enseignants' : 'Afficher enseignants' }}</span>
          <span class="text-xs bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">{{
            teachers.length
          }}</span>
        </button>
      </div>

      <div class="flex-1 min-h-0 w-full flex gap-4 overflow-hidden relative">
        <transition
          enter-active-class="transition-all duration-300 ease-out"
          leave-active-class="transition-all duration-200 ease-in"
          enter-from-class="-translate-x-full opacity-0"
          leave-to-class="-translate-x-full opacity-0"
        >
          <TeachersListManager
            v-if="showTeachers"
            v-model:selected-teacher-ids="selectedTeacherIds"
            :teachers="teachers"
            :has-add="!isReaderOrExtended"
            class="calendar-teachers w-64 sm:w-72 min-w-[15rem] max-w-[18rem] h-full flex-shrink-0 z-10"
          />
        </transition>

        <div class="flex-1 min-w-0 h-full overflow-x-auto">
          <CalendarTable :readonly="isReaderOrExtended" />
        </div>
      </div>
    </div>
  </AdminLayout>
</template>

<style scoped>
:deep(.calendar-teachers .selectionnable-button-editable > .icon-button:last-child) {
  display: none;
}
</style>
