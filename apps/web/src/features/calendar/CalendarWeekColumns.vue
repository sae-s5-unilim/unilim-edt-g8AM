<script setup lang="ts">
import { computed } from 'vue';
import CalendarColumnCell from '@/features/calendar/CalendarColumnCell.vue';
import { SlotType, type CalendarWeek } from '@/types/models/calendars';
import { buildPublicRows, findGroup, totalHours } from '@/features/calendar/weekColumns';
import { formatHours } from '@/features/calendar/hoursFormat';
import { useHeaderColors } from '@/features/calendar/headerColors';

/**
 * Semaines en colonnes : une colonne par semaine, une ligne par promotion (CM), groupe (TD) et
 * sous-groupe (TP), le total de l'année à droite. Le tableau défile dans le cadre de
 * `CalendarTable` : les semaines restent en haut, les publics à gauche, le total à droite.
 */
const props = defineProps<{
  weeksData: CalendarWeek[];
  readonly?: boolean;
}>();

const rows = computed(() =>
  buildPublicRows(props.weeksData).map((row, index, all) => ({
    ...row,
    lastOfType: all[index + 1]?.type !== row.type,
    total: formatHours(totalHours(props.weeksData, row.type, row.id)),
    cells: props.weeksData.map((week) => ({ week, group: findGroup(week, row.type, row.id) })),
  })),
);

const headerColors = useHeaderColors();

/** Fond de l'étiquette CM, TD ou TP d'une ligne : la couleur des en-têtes du tableau en lignes. */
const typeColor = (type: SlotType): string | undefined =>
  type === SlotType.SAE ? undefined : headerColors.value[type];
</script>

<template>
  <table class="border-separate border-spacing-0 text-sm">
    <thead>
      <tr>
        <th
          scope="col"
          class="sticky left-0 top-0 z-30 border-b-2 border-r-2 border-gray-300 bg-slate-100"
        >
          <span class="sr-only">Public</span>
        </th>
        <th
          v-for="week in weeksData"
          :key="week.id"
          scope="col"
          class="sticky top-0 z-20 h-10 min-w-28 border-b-2 border-r-2 border-gray-200 bg-[#FFE5DA] font-semibold"
        >
          S {{ week.week }}
        </th>
        <th
          scope="col"
          class="sticky right-0 top-0 z-30 min-w-20 border-b-2 border-l-2 border-gray-200 bg-white px-2 font-semibold"
          title="Heures prévues sur toutes les semaines"
        >
          Année
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.key">
        <th
          scope="row"
          :class="[
            'sticky left-0 z-10 h-px border-r-2 border-r-gray-300 bg-white p-0 text-left font-semibold',
            row.lastOfType ? 'border-b-4 border-b-gray-200' : 'border-b-2 border-b-gray-200',
          ]"
        >
          <span class="flex h-full min-h-9 items-center gap-2 pr-3">
            <span
              class="flex w-9 self-stretch items-center justify-center text-xs font-bold"
              :style="{ backgroundColor: typeColor(row.type) }"
            >
              {{ row.type }}
            </span>
            <span class="whitespace-nowrap text-xs">{{ row.label }}</span>
          </span>
        </th>
        <td
          v-for="cell in row.cells"
          :key="cell.week.id"
          :class="[
            'h-px bg-white p-0 align-top border-r-2 border-gray-200',
            row.lastOfType ? 'border-b-4' : 'border-b-2',
          ]"
        >
          <CalendarColumnCell
            v-if="cell.group"
            :group-data="cell.group"
            :week-data="cell.week"
            :readonly="readonly"
          />
        </td>
        <td
          :class="[
            'sticky right-0 z-10 border-l-2 border-gray-200 bg-white px-2 text-center tabular-nums',
            row.lastOfType ? 'border-b-4' : 'border-b-2',
          ]"
        >
          {{ row.total }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
