<script setup lang="ts">
import { computed } from 'vue';
import { useHeaderColors } from '@/features/calendar/headerColors';
import { formatHours } from '@/features/service/serviceRows';
import {
  CELL_STATE_LABELS,
  cellLabel,
  type ComparisonCell,
  type WeekComparison,
} from './weekComparison';

const props = defineProps<{
  comparison: WeekComparison;
  selectedKey: string | null;
  /** Plein écran : cases plus grandes et intitulés complets des ressources. */
  large?: boolean;
}>();

const emit = defineEmits<{ select: [key: string] }>();

const headerColors = useHeaderColors();

/** Bandes au-dessus des publics, aux couleurs des en-têtes CM, TD, TP du prévisionnel. */
const bands = computed(() =>
  (
    [
      { label: 'CM', kind: 'promotion' },
      { label: 'TD', kind: 'group' },
      { label: 'TP', kind: 'subgroup' },
    ] as const
  )
    .map((band) => ({
      ...band,
      color: headerColors.value[band.label],
      ...band,
      span: props.comparison.audiences.filter((a) => a.kind === band.kind).length,
    }))
    .filter((band) => band.span > 0),
);

const hours = (minutes: number) => formatHours(minutes / 60);

const cellSize = computed(() => (props.large ? 'h-10 w-14 text-sm' : 'h-7 w-8 text-xs'));

const CELL_CLASSES: Record<ComparisonCell['state'], string> = {
  ok: 'border-transparent bg-green-100 font-semibold text-green-800',
  missing: 'cell-missing border-amber-600 text-amber-900',
  changed: 'border-2 border-amber-600 bg-white text-amber-900',
  extra: 'border-violet-500 bg-edit text-violet-800',
};
</script>

<template>
  <table class="border-separate border-spacing-[3px] tabular-nums">
    <thead>
      <tr>
        <th />
        <th
          v-for="band in bands"
          :key="band.label"
          :colspan="band.span"
          class="rounded-md font-semibold text-gray-700"
          :class="large ? 'h-8 text-sm' : 'h-6 text-xs'"
          :style="{ backgroundColor: band.color }"
        >
          {{ band.label }}
        </th>
        <th class="px-1 text-[11px] font-semibold text-ink-muted">heures</th>
      </tr>
      <tr>
        <th />
        <th
          v-for="audience in comparison.audiences"
          :key="audience.key"
          class="rounded bg-slate-100 px-1 font-semibold text-ink"
          :class="large ? 'h-7 text-xs' : 'h-6 text-[11px]'"
        >
          {{ audience.name }}
        </th>
        <th class="px-1 text-[11px] font-normal text-ink-muted">placé/prévu</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in comparison.rows" :key="row.teachingId">
        <th
          scope="row"
          class="truncate pr-1.5 text-left font-semibold text-ink"
          :class="large ? 'max-w-[20rem] text-sm' : 'max-w-[5.5rem] text-xs'"
          :title="row.title"
        >
          {{ large ? row.title : row.code }}
        </th>
        <td v-for="(cell, index) in row.cells" :key="comparison.audiences[index]?.key">
          <span
            v-if="!cell"
            class="block rounded-md bg-slate-50"
            :class="cellSize"
            aria-hidden="true"
          />
          <button
            v-else
            type="button"
            class="grid place-items-center rounded-md border font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500"
            :class="[
              cellSize,
              CELL_CLASSES[cell.state],
              { 'ring-2 ring-ink ring-offset-2': cell.key === selectedKey },
            ]"
            :aria-pressed="cell.key === selectedKey"
            :aria-label="`${row.code}, ${comparison.audiences[index]?.name} : ${CELL_STATE_LABELS[cell.state]}`"
            @click="emit('select', cell.key)"
          >
            {{ cellLabel(cell) }}
          </button>
        </td>
        <td
          class="whitespace-nowrap px-1 text-center text-[11px] font-bold"
          :class="row.doneMinutes < row.plannedMinutes ? 'text-amber-800' : 'text-ink-muted'"
        >
          {{ hours(row.doneMinutes) }}/{{ hours(row.plannedMinutes) }}
        </td>
      </tr>
      <tr>
        <th scope="row" class="pr-1.5 text-left text-xs font-semibold text-ink">Total</th>
        <td
          v-for="(total, index) in comparison.totals"
          :key="comparison.audiences[index]?.key"
          class="whitespace-nowrap text-center text-[11px] font-bold"
          :class="total.doneMinutes < total.plannedMinutes ? 'text-amber-800' : 'text-ink-muted'"
        >
          {{ hours(total.doneMinutes) }}/{{ hours(total.plannedMinutes) }}
        </td>
        <td
          class="whitespace-nowrap px-1 text-center text-[11px] font-bold"
          :class="
            comparison.doneMinutes < comparison.plannedMinutes ? 'text-amber-800' : 'text-ink-muted'
          "
        >
          {{ hours(comparison.doneMinutes) }}/{{ hours(comparison.plannedMinutes) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
/* Hachures : il manque des heures dans l'EDT. */
.cell-missing {
  background: repeating-linear-gradient(-45deg, #fef3c7 0 4px, #fde68a 4px 8px);
}
</style>
