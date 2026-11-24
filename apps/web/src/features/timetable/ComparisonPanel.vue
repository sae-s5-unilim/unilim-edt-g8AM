<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Maximize2, Minimize2, TriangleAlert, X } from 'lucide-vue-next';
import { useDialogEscape } from '@/ui/popup/dialogStack';
import ComparisonMatrix from './ComparisonMatrix.vue';
import {
  CELL_STATE_LABELS,
  coursePlanned,
  courseWhere,
  type ComparisonCell,
  type WeekComparison,
} from './weekComparison';

const props = defineProps<{
  comparison: WeekComparison | null;
  /** « BUT1 · Semaine 4 ». */
  subtitle: string;
  loading: boolean;
  error: string | null;
}>();

const emit = defineEmits<{ close: [] }>();

const selectedKey = ref<string | null>(null);

/** Plein écran : le panneau couvre la page ; Échap ou « Réduire » le remet à côté de la grille. */
const expanded = ref(false);
useDialogEscape(expanded, () => {
  expanded.value = false;
});

function close() {
  expanded.value = false;
  emit('close');
}

const cells = computed(() =>
  (props.comparison?.rows ?? []).flatMap((row) =>
    row.cells.flatMap((cell, index) =>
      cell ? [{ cell, row, audience: props.comparison?.audiences[index] }] : [],
    ),
  ),
);

/** Après un rechargement, on garde la case choisie si elle existe encore, sinon le premier écart. */
watch(
  cells,
  (list) => {
    if (list.some(({ cell }) => cell.key === selectedKey.value)) return;
    selectedKey.value = list.find(({ cell }) => cell.state !== 'ok')?.cell.key ?? null;
  },
  { immediate: true },
);

const selected = computed(() => cells.value.find(({ cell }) => cell.key === selectedKey.value));

const BADGE: Record<string, string> = {
  CM: 'badge-course-cm',
  TD: 'badge-course-td',
  TP: 'badge-course-tp',
  SAE: 'badge-course-sae',
};

const LEGEND: { state: ComparisonCell['state']; label: string; class: string }[] = [
  { state: 'ok', label: 'Comme prévu', class: 'bg-green-100 border-green-200' },
  {
    state: 'missing',
    label: 'Manque (absent ou en attente)',
    class: 'cell-missing border-amber-600',
  },
  { state: 'changed', label: 'Modifié', class: 'border-2 border-amber-600 bg-white' },
  { state: 'extra', label: 'En plus', class: 'border-violet-500 bg-edit' },
];
</script>

<template>
  <aside
    id="week-comparison-panel"
    class="flex flex-col text-sm"
    :class="
      expanded
        ? 'fixed inset-0 z-[9000] gap-5 overflow-y-auto bg-white p-6 sm:p-8'
        : 'w-full flex-shrink-0 gap-3 border-t border-slate-200 pt-4 xl:w-[34rem] xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0'
    "
    :role="expanded ? 'dialog' : undefined"
    :aria-modal="expanded ? 'true' : undefined"
    aria-labelledby="week-comparison-title"
  >
    <div class="flex items-start justify-between gap-3">
      <div>
        <h3
          id="week-comparison-title"
          class="font-bold text-ink"
          :class="expanded ? 'text-xl' : 'text-base'"
        >
          Prévu / EDT
        </h3>
        <p class="text-xs text-ink-muted">{{ subtitle }} · en heures</p>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn btn-sm"
          :aria-pressed="expanded"
          @click="expanded = !expanded"
        >
          <component :is="expanded ? Minimize2 : Maximize2" :size="14" aria-hidden="true" />
          {{ expanded ? 'Réduire' : 'Plein écran' }}
        </button>
        <button type="button" class="btn btn-close" aria-label="Fermer le panneau" @click="close">
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
    </div>

    <p v-if="error" class="banner-error">{{ error }}</p>
    <p v-else-if="loading && !comparison" class="text-ink-muted">Comparaison en cours…</p>
    <p v-else-if="!comparison || comparison.rows.length === 0" class="state-empty">
      Rien n'est prévu ni placé pour cette promotion cette semaine.
    </p>
    <div
      v-else
      class="flex flex-col"
      :class="expanded ? 'gap-6 2xl:flex-row 2xl:items-start' : 'gap-3'"
    >
      <div class="flex min-w-0 flex-col gap-3">
        <div class="overflow-x-auto">
          <ComparisonMatrix
            :comparison="comparison"
            :selected-key="selectedKey"
            :large="expanded"
            @select="selectedKey = $event"
          />
        </div>

        <ul class="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-ink-muted">
          <li v-for="item in LEGEND" :key="item.state" class="inline-flex items-center gap-1.5">
            <span
              class="inline-block h-3 w-4 rounded-sm border"
              :class="item.class"
              aria-hidden="true"
            />
            {{ item.label }}
          </li>
        </ul>
      </div>

      <section
        v-if="selected"
        class="flex min-w-0 flex-col gap-1.5 border-t border-slate-200 pt-3"
        :class="{ '2xl:flex-1 2xl:border-l 2xl:border-t-0 2xl:pl-6 2xl:pt-0': expanded }"
        aria-live="polite"
      >
        <h4 class="text-sm font-semibold text-ink">
          {{ selected.row.title }} · {{ selected.audience?.name }} :
          {{ CELL_STATE_LABELS[selected.cell.state] }}
        </h4>
        <div
          v-for="(course, index) in selected.cell.courses"
          :key="course.entry?.id ?? `slot-${course.slot?.id ?? index}`"
          class="grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2"
        >
          <span class="badge-course justify-center" :class="BADGE[course.courseType]">
            {{ course.courseType }}
          </span>
          <div class="min-w-0">
            <p class="font-semibold text-ink">{{ coursePlanned(course) }}</p>
            <p
              class="text-xs"
              :class="
                course.status === 'absent' || course.status === 'waiting'
                  ? 'font-semibold text-amber-800'
                  : 'text-ink-muted'
              "
            >
              {{ courseWhere(course) }}
            </p>
            <p
              v-for="change in course.changes"
              :key="change"
              class="text-xs font-semibold text-amber-800"
            >
              {{ change }}
            </p>
          </div>
        </div>
      </section>
    </div>

    <p class="flex items-center gap-1.5 text-xs text-ink-muted">
      <TriangleAlert :size="14" class="flex-none text-amber-600" aria-hidden="true" />
      Avertissement seulement : rien n'empêche d'enregistrer ni de générer.
    </p>
  </aside>
</template>

<style scoped>
.cell-missing {
  background: repeating-linear-gradient(-45deg, #fef3c7 0 4px, #fde68a 4px 8px);
}
</style>
