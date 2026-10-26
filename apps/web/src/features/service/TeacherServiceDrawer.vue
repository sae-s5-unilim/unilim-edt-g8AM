<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import type { TeacherYearService, YearService } from '@unilim-edt/shared';
import TeacherServiceDetail from './TeacherServiceDetail.vue';
import { statusLabel } from './serviceRows';

/** Panneau de détail à droite de la page Service (#386). Échap ou le voile le ferment. */
const props = defineProps<{
  teacher: TeacherYearService;
  yearWeeks: YearService['weeks'];
  yearName: string;
  initialTab?: 'teachings' | 'weeks';
  highlightedWeekId?: number | null;
}>();
const emit = defineEmits<{ close: []; openTeaching: [teachingId: number] }>();

const closeButton = ref<HTMLButtonElement | null>(null);
const onKeydown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape') emit('close');
};
onMounted(async () => {
  document.addEventListener('keydown', onKeydown);
  await nextTick();
  closeButton.value?.focus();
});
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="fixed inset-0 z-40 bg-slate-900/35" aria-hidden="true" @click="emit('close')"></div>
  <aside
    role="dialog"
    aria-modal="true"
    :aria-label="`Service de ${props.teacher.firstName} ${props.teacher.lastName}`"
    class="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col gap-4 overflow-y-auto bg-gray-50 p-5 shadow-2xl"
  >
    <header class="flex items-start justify-between gap-3">
      <div>
        <h3 class="text-lg font-bold text-gray-900">
          {{ teacher.firstName }} {{ teacher.lastName }}
        </h3>
        <p class="text-sm text-gray-600">
          {{ statusLabel(teacher.status) }} · {{ teacher.acronym }} · {{ yearName }}
        </p>
      </div>
      <button
        ref="closeButton"
        type="button"
        class="rounded-md bg-red-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-600"
        @click="emit('close')"
      >
        Fermer
      </button>
    </header>
    <TeacherServiceDetail
      :teacher="teacher"
      :year-weeks="yearWeeks"
      :initial-tab="initialTab"
      :highlighted-week-id="highlightedWeekId"
      can-open-teaching
      @open-teaching="(id) => emit('openTeaching', id)"
    />
  </aside>
</template>
