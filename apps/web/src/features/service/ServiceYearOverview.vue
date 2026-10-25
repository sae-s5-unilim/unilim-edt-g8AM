<script setup lang="ts">
import { computed } from 'vue';
import type { TeacherYearService, YearService } from '@unilim-edt/shared';
import { formatHours, heatLevel } from './serviceRows';

/**
 * Vue d'ensemble des semaines (#387) : une ligne par enseignant, une case par semaine, plus
 * foncée quand il y a plus d'heures. Un numéro de semaine ouvre son compte rendu, un nom ouvre
 * le détail de l'enseignant.
 */
const props = defineProps<{
  teachers: TeacherYearService[];
  yearWeeks: YearService['weeks'];
  weekNumber: number;
}>();
const emit = defineEmits<{ selectWeek: [weekNumber: number]; openTeacher: [teacherId: number] }>();

const LEVELS = ['bg-gray-100', 'bg-blue-100', 'bg-blue-200', 'bg-blue-300', 'bg-blue-500'];
/** Les enseignants sans aucun cours de l'année ne feraient qu'une ligne vide. */
const rows = computed(() =>
  props.teachers
    .filter((t) => t.weeks.length > 0)
    .map((t) => ({
      teacher: t,
      cells: props.yearWeeks.map((w) => {
        const eq = t.weeks.find((tw) => tw.weekNumber === w.weekNumber)?.hours.equivalentTd ?? 0;
        return { weekNumber: w.weekNumber, eq, level: heatLevel(eq) };
      }),
    })),
);
const hidden = computed(() => props.teachers.length - rows.value.length);
</script>

<template>
  <section class="rounded-lg bg-white p-4 shadow-sm" aria-label="Vue d’ensemble des semaines">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-semibold text-gray-800">Vue d’ensemble des semaines</h3>
      <p class="flex flex-wrap items-center gap-1.5 text-xs text-gray-500" aria-hidden="true">
        Éq. TD :
        <span :class="['inline-block h-3 w-3 rounded-sm', LEVELS[0]]"></span>0
        <span :class="['inline-block h-3 w-3 rounded-sm', LEVELS[1]]"></span>&lt; 4 h
        <span :class="['inline-block h-3 w-3 rounded-sm', LEVELS[2]]"></span>&lt; 8 h
        <span :class="['inline-block h-3 w-3 rounded-sm', LEVELS[3]]"></span>&lt; 12 h
        <span :class="['inline-block h-3 w-3 rounded-sm', LEVELS[4]]"></span>12 h et +
      </p>
    </div>
    <div class="overflow-x-auto">
      <table class="border-separate border-spacing-0.5 text-xs">
        <thead>
          <tr>
            <th scope="col" class="sticky left-0 bg-white pr-2 text-left text-gray-500">
              Enseignant
            </th>
            <th v-for="w in yearWeeks" :key="w.weekId" scope="col" class="font-normal">
              <button
                type="button"
                :class="[
                  'h-7 min-w-7 rounded px-1 tabular-nums',
                  w.weekNumber === weekNumber
                    ? 'bg-pink-100 font-bold text-gray-900 ring-1 ring-gray-800'
                    : 'text-gray-500 hover:bg-gray-100',
                ]"
                :aria-pressed="w.weekNumber === weekNumber"
                :aria-label="`Compte rendu de la semaine ${w.weekNumber}`"
                @click="emit('selectWeek', w.weekNumber)"
              >
                {{ w.weekNumber }}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.teacher.teacherId">
            <th scope="row" class="sticky left-0 bg-white pr-2 text-left font-semibold">
              <button
                type="button"
                class="whitespace-nowrap hover:underline"
                :title="`${row.teacher.firstName} ${row.teacher.lastName}`"
                :aria-label="`Détail du service de ${row.teacher.firstName} ${row.teacher.lastName}`"
                @click="emit('openTeacher', row.teacher.teacherId)"
              >
                {{ row.teacher.acronym }}
              </button>
            </th>
            <td
              v-for="cell in row.cells"
              :key="cell.weekNumber"
              :class="[
                'h-5 min-w-7 rounded-sm',
                LEVELS[cell.level],
                cell.weekNumber === weekNumber ? 'ring-2 ring-gray-800 ring-inset' : '',
              ]"
              :title="`${row.teacher.firstName} ${row.teacher.lastName} · semaine ${cell.weekNumber} : ${formatHours(cell.eq)} h éq. TD`"
            ></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="hidden > 0" class="mt-2 text-xs text-gray-500">
      {{ hidden }} enseignant{{ hidden > 1 ? 's' : '' }} sans aucun cours cette année
      {{ hidden > 1 ? 'ne sont' : 'n’est' }} pas affiché{{ hidden > 1 ? 's' : '' }}.
    </p>
  </section>
</template>
