<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import { api, errorMessage } from '@/api/client';
import { useCalendarStore } from '@/stores/calendar';
import type { Teaching } from '@/types/models/teachings';
import type { CalendarGroup } from '@/types/models/calendars';
import { hoursError } from '@/features/calendar/durationError';
import { buildSlotPayload } from '@/features/calendar/slotPayload';
import { clampToViewport } from '@/features/calendar/popoverPosition';
import { useYearTeachers } from '@/features/calendar/useYearTeachers';

/**
 * Ajout rapide d'un créneau : une bulle ouverte au clic dans une case, avec l'enseignant et les
 * heures. Le type de cours, le groupe et la semaine viennent de la case. « Plus d'options… » ouvre la
 * fenêtre complète (évaluation, autonomie, remplacé, neutralisé).
 */
const props = defineProps<{ teaching: Teaching }>();
const emit = defineEmits<{ 'slot-created': [] }>();

const store = useCalendarStore();
const { teachers, loading: teachersLoading, error: teachersError } = useYearTeachers();

const titleId = useId();
const teacherFieldId = useId();
const hoursFieldId = useId();

const data = computed(() => store.quickAddData);
const panel = ref<HTMLElement | null>(null);
const teacherSelect = ref<HTMLSelectElement | null>(null);
const hoursInput = ref<HTMLInputElement | null>(null);
const position = ref({ left: 0, top: 0 });

const teacherId = ref<number | ''>('');
const hours = ref<number | string>('');
const attempted = ref(false);
const saving = ref(false);
const apiMessage = ref<string | null>(null);

const groupLabel = (group: CalendarGroup): string => group.name ?? group.label ?? group.code ?? '';

const heading = computed(() => (data.value ? groupLabel(data.value.groupData) : ''));
const badgeClass = computed(() => `badge-course badge-course-${data.value?.type.toLowerCase()}`);
const teacherMessage = computed(() =>
  attempted.value && teacherId.value === '' ? 'Choisissez un enseignant.' : null,
);
const hoursMessage = computed(() => (attempted.value ? hoursError(hours.value) : null));

const close = (): void => store.hideQuickAdd();

const place = (): void => {
  const element = panel.value;
  if (!element || !data.value) return;
  position.value = clampToViewport(
    { x: data.value.x, y: data.value.y },
    { width: element.offsetWidth, height: element.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight },
  );
};

watch(data, async (current) => {
  if (!current) return;
  const active = store.activeTeacherId;
  teacherId.value = active !== null && teachers.value.some((t) => t.id === active) ? active : '';
  hours.value = '';
  attempted.value = false;
  saving.value = false;
  apiMessage.value = null;
  position.value = { left: current.x, top: current.y };
  await nextTick();
  place();
  (teacherId.value === '' ? teacherSelect.value : hoursInput.value)?.focus();
});

// Un clic hors de la bulle la ferme ; le clic suivant (une autre case, par exemple) agit ensuite.
const onPointerDown = (event: MouseEvent): void => {
  if (panel.value && !panel.value.contains(event.target as Node)) close();
};
watch(
  () => data.value !== null,
  (open) => {
    if (open) document.addEventListener('mousedown', onPointerDown, true);
    else document.removeEventListener('mousedown', onPointerDown, true);
  },
  { immediate: true },
);
onBeforeUnmount(() => document.removeEventListener('mousedown', onPointerDown, true));

const submit = async (): Promise<void> => {
  const current = data.value;
  if (!current || saving.value) return;
  attempted.value = true;
  apiMessage.value = null;
  if (teacherId.value === '' || hoursError(hours.value)) return;

  saving.value = true;
  try {
    await api.post(
      '/slots',
      buildSlotPayload({
        type: current.type,
        groupData: current.groupData,
        weekId: current.weekData.id,
        teachingId: props.teaching.id,
        hours: Number(hours.value),
        teacherIds: [teacherId.value],
      }),
    );
    store.hideQuickAdd();
    emit('slot-created');
  } catch (error) {
    apiMessage.value = errorMessage(error);
  } finally {
    saving.value = false;
  }
};

const openFullForm = (): void => {
  const current = data.value;
  if (!current) return;
  store.hideQuickAdd();
  store.showAddCalendarPopup({
    type: current.type,
    groupData: current.groupData,
    weekData: current.weekData,
    teacherIds: teacherId.value === '' ? [] : [teacherId.value],
    hours: hours.value === '' ? undefined : String(hours.value),
  });
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="data"
      ref="panel"
      role="dialog"
      :aria-labelledby="titleId"
      class="fixed z-50 w-72 max-w-[calc(100vw-16px)] rounded-card border border-slate-300 bg-white p-3.5 shadow-pop"
      :style="{ left: `${position.left}px`, top: `${position.top}px` }"
      @keydown.esc.stop="close"
    >
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex items-center gap-2">
          <span :class="badgeClass">{{ data.type }}</span>
          <h2 :id="titleId" class="min-w-0 flex-1 truncate text-sm font-bold text-ink">
            Ajouter un créneau<span v-if="heading"> · {{ heading }}</span>
          </h2>
          <button
            type="button"
            class="btn btn-icon btn-sm"
            aria-label="Fermer"
            title="Fermer"
            @click="close"
          >
            ×
          </button>
        </div>

        <div class="flex flex-col gap-1">
          <label :for="teacherFieldId" class="text-xs font-semibold text-ink-muted">
            Enseignant
          </label>
          <select
            :id="teacherFieldId"
            ref="teacherSelect"
            v-model="teacherId"
            class="rounded-ctl border border-slate-300 bg-white px-2.5 py-2 text-sm text-ink"
            :disabled="teachersLoading"
            :aria-invalid="teacherMessage ? 'true' : undefined"
          >
            <option value="" disabled>
              {{ teachersLoading ? 'Chargement…' : 'Choisir un enseignant…' }}
            </option>
            <option v-for="teacher in teachers" :key="teacher.id" :value="teacher.id">
              {{ teacher.name }}
            </option>
          </select>
          <p v-if="teacherMessage || teachersError" class="text-xs text-danger">
            {{ teacherMessage ?? teachersError }}
          </p>
        </div>

        <div class="flex flex-col gap-1">
          <label :for="hoursFieldId" class="text-xs font-semibold text-ink-muted">Heures</label>
          <input
            :id="hoursFieldId"
            ref="hoursInput"
            v-model="hours"
            type="number"
            min="0.5"
            step="0.5"
            placeholder="ex : 1.5"
            class="rounded-ctl border border-slate-300 bg-white px-2.5 py-2 text-sm text-ink"
            :aria-invalid="hoursMessage ? 'true' : undefined"
          />
          <p v-if="hoursMessage" class="text-xs text-danger">{{ hoursMessage }}</p>
        </div>

        <p v-if="apiMessage" class="text-xs text-danger" role="alert">{{ apiMessage }}</p>

        <div class="flex items-center justify-between gap-2">
          <button type="button" class="btn btn-ghost btn-sm" @click="openFullForm">
            Plus d'options…
          </button>
          <button type="submit" class="btn btn-success" :disabled="saving">Ajouter</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>
