<script setup lang="ts">
import { useId, watch } from 'vue';
import Icon from '@/ui/Icon.vue';
import { useCalendarStore } from '@/stores/calendar';
import { useYearTeachers } from '@/features/calendar/useYearTeachers';

/**
 * Enseignant à placer : celui qu'on choisit ici est proposé d'office dans la bulle d'ajout d'un
 * créneau. Sans choix, l'enseignant se choisit à chaque ajout.
 */
const store = useCalendarStore();
const { teachers, loading, error } = useYearTeachers();
const fieldId = useId();

// Un enseignant choisi pour une autre année n'existe plus dans la liste : on l'oublie.
watch(teachers, (list) => {
  if (store.activeTeacherId !== null && !list.some((t) => t.id === store.activeTeacherId)) {
    store.setActiveTeacher(null);
  }
});

const onChange = (event: Event): void => {
  const value = (event.target as HTMLSelectElement).value;
  store.setActiveTeacher(value === '' ? null : Number(value));
};
</script>

<template>
  <div class="flex flex-col gap-1">
    <label :for="fieldId" class="text-xs font-semibold text-ink-muted">Enseignant à placer</label>
    <div class="flex items-center gap-1.5">
      <select
        :id="fieldId"
        class="h-9 min-w-[14rem] max-w-full rounded-ctl border border-slate-300 bg-white px-2.5 text-sm text-ink"
        :disabled="loading"
        :value="store.activeTeacherId ?? ''"
        @change="onChange"
      >
        <option value="">{{ loading ? 'Chargement…' : 'Aucun, à choisir à chaque ajout' }}</option>
        <option v-for="teacher in teachers" :key="teacher.id" :value="teacher.id">
          {{ teacher.name }}
        </option>
      </select>
      <button
        v-if="store.activeTeacherId !== null"
        type="button"
        class="btn btn-icon btn-sm"
        aria-label="Retirer l'enseignant choisi"
        title="Retirer l'enseignant choisi"
        @click="store.setActiveTeacher(null)"
      >
        <Icon name="X" :size="14" color="currentColor" />
      </button>
    </div>
    <p v-if="error" class="text-xs text-danger">{{ error }}</p>
  </div>
</template>
