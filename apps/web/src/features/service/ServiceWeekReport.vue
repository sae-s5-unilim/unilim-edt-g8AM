<script setup lang="ts">
import { computed } from 'vue';
import type { TeacherYearService, YearService } from '@unilim-edt/shared';
import {
  busyWeekNumbers,
  formatHours,
  progressPercent,
  teachingCode,
  weekReport,
} from './serviceRows';

/**
 * Compte rendu d'une semaine (#387) : qui a eu cours, sur quelles ressources, et où en est chacun
 * à la fin de la semaine.
 */
const props = defineProps<{
  teachers: TeacherYearService[];
  yearWeeks: YearService['weeks'];
  weekNumber: number;
}>();
const emit = defineEmits<{ selectWeek: [weekNumber: number]; openTeacher: [teacherId: number] }>();

const report = computed(() => weekReport(props.teachers, props.weekNumber));
const current = computed(() => props.yearWeeks.find((w) => w.weekNumber === props.weekNumber));
const firstWeek = computed(() => props.yearWeeks[0]?.weekNumber ?? 1);
const lastWeek = computed(() => props.yearWeeks.at(-1)?.weekNumber ?? 1);
const busy = computed(() => busyWeekNumbers(props.teachers));
const previousBusy = computed(() => [...busy.value].reverse().find((n) => n < props.weekNumber));
const nextBusy = computed(() => busy.value.find((n) => n > props.weekNumber));

const titles = computed(() => {
  const map = new Map<number, string>();
  props.teachers.forEach((t) => t.teachings.forEach((r) => map.set(r.teachingId, r.title)));
  return map;
});
const totals = computed(() => {
  const weeks = report.value.active.map((row) => row.week);
  return {
    equivalentTd:
      Math.round(weeks.reduce((sum, w) => sum + (w?.hours.equivalentTd ?? 0), 0) * 10) / 10,
    teachings: new Set(weeks.flatMap((w) => w?.teachings.map((t) => t.teachingId) ?? [])).size,
  };
});
const cumulativePercent = (row: {
  teacher: TeacherYearService;
  cumulative: number;
}): number | null => progressPercent({ ...row.teacher, serviceEquivalentTd: row.cumulative });
</script>

<template>
  <section class="flex flex-col gap-4" :aria-label="`Compte rendu de la semaine ${weekNumber}`">
    <div class="flex flex-wrap items-center gap-3">
      <div class="inline-flex items-center rounded-md border border-gray-300 bg-white">
        <button
          type="button"
          class="px-3 py-2 text-gray-700 disabled:opacity-40"
          aria-label="Semaine précédente"
          :disabled="weekNumber <= firstWeek"
          @click="emit('selectWeek', weekNumber - 1)"
        >
          ‹
        </button>
        <label class="sr-only" for="service-week">Semaine</label>
        <select
          id="service-week"
          class="border-0 text-sm font-semibold focus:ring-0"
          :value="weekNumber"
          @change="emit('selectWeek', Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="w in yearWeeks" :key="w.weekId" :value="w.weekNumber">
            Semaine {{ w.weekNumber
            }}{{ w.weekName && w.weekName !== `S${w.weekNumber}` ? ` (${w.weekName})` : '' }}
          </option>
        </select>
        <button
          type="button"
          class="px-3 py-2 text-gray-700 disabled:opacity-40"
          aria-label="Semaine suivante"
          :disabled="weekNumber >= lastWeek"
          @click="emit('selectWeek', weekNumber + 1)"
        >
          ›
        </button>
      </div>
      <p class="text-sm text-gray-600">
        Qui a fait quoi cette semaine, sur quelles ressources, et où en est chacun à la fin de la
        semaine.
      </p>
    </div>

    <div
      v-if="report.active.length === 0"
      class="rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center"
    >
      <h3 class="font-semibold text-gray-800">
        Aucun cours placé en semaine {{ weekNumber }}{{ current ? ` (${current.weekName})` : '' }}
      </h3>
      <p class="mt-1 text-sm text-gray-600">Semaine de vacances, ou pas encore planifiée.</p>
      <div class="mt-3 flex flex-wrap justify-center gap-2">
        <button
          v-if="previousBusy !== undefined"
          type="button"
          class="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold"
          @click="emit('selectWeek', previousBusy)"
        >
          ‹ Semaine {{ previousBusy }}
        </button>
        <button
          v-if="nextBusy !== undefined"
          type="button"
          class="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold"
          @click="emit('selectWeek', nextBusy)"
        >
          Semaine {{ nextBusy }} ›
        </button>
      </div>
    </div>

    <template v-else>
      <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div class="rounded-lg bg-white p-4 shadow-sm">
          <p class="text-xs font-semibold text-gray-500">Équivalent TD de la semaine</p>
          <p class="text-2xl font-bold text-gray-900">
            {{ formatHours(totals.equivalentTd) }} <span class="text-sm font-normal">h</span>
          </p>
        </div>
        <div class="rounded-lg bg-white p-4 shadow-sm">
          <p class="text-xs font-semibold text-gray-500">Enseignants qui interviennent</p>
          <p class="text-2xl font-bold text-gray-900">
            {{ report.active.length }}
            <span class="text-sm font-normal">/ {{ teachers.length }}</span>
          </p>
        </div>
        <div class="rounded-lg bg-white p-4 shadow-sm">
          <p class="text-xs font-semibold text-gray-500">Ressources enseignées</p>
          <p class="text-2xl font-bold text-gray-900">{{ totals.teachings }}</p>
        </div>
      </div>

      <div class="overflow-x-auto rounded-lg bg-white shadow-sm">
        <table class="min-w-full text-sm" :aria-label="`Compte rendu de la semaine ${weekNumber}`">
          <thead class="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th scope="col" class="px-3 py-2 text-left">Enseignant</th>
              <th scope="col" class="px-3 py-2 text-left">Ressources de la semaine</th>
              <th scope="col" class="px-3 py-2 text-right">CM</th>
              <th scope="col" class="px-3 py-2 text-right">TD</th>
              <th scope="col" class="px-3 py-2 text-right">TP / SAÉ</th>
              <th scope="col" class="px-3 py-2 text-right">Éq. TD</th>
              <th scope="col" class="px-3 py-2 text-left">Cumul fin S{{ weekNumber }} / dû</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="row in report.active" :key="row.teacher.teacherId" class="hover:bg-gray-50">
              <td class="px-3 py-2 whitespace-nowrap">
                <button
                  type="button"
                  class="-my-1 min-h-7 py-1 font-semibold text-gray-900 underline-offset-2 hover:underline"
                  :data-teacher-id="row.teacher.teacherId"
                  :aria-label="`Détail du service de ${row.teacher.firstName} ${row.teacher.lastName}`"
                  @click="emit('openTeacher', row.teacher.teacherId)"
                >
                  {{ row.teacher.firstName }} {{ row.teacher.lastName }}
                </button>
              </td>
              <td class="px-3 py-2">
                <div class="flex flex-wrap gap-1">
                  <span
                    v-for="t in row.week?.teachings ?? []"
                    :key="t.teachingId"
                    class="rounded bg-violet-100 px-1.5 py-0.5 text-xs font-semibold text-violet-900 whitespace-nowrap"
                    :title="titles.get(t.teachingId)"
                    >{{ teachingCode(titles.get(t.teachingId) ?? '') }} ·
                    {{ formatHours(t.equivalentTd) }} h</span
                  >
                </div>
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ formatHours(row.week?.hours.CM ?? 0) }}
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ formatHours(row.week?.hours.TD ?? 0) }}
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ formatHours((row.week?.hours.TP ?? 0) + (row.week?.hours.SAE ?? 0)) }}
              </td>
              <td class="px-3 py-2 text-right font-semibold tabular-nums">
                {{ formatHours(row.week?.hours.equivalentTd ?? 0) }}
              </td>
              <td class="px-3 py-2">
                <div class="flex min-w-48 items-center gap-2">
                  <span class="w-24 text-xs tabular-nums whitespace-nowrap"
                    >{{ formatHours(row.cumulative) }}
                    {{ row.teacher.dueHours === null ? 'h' : `/ ${row.teacher.dueHours} h` }}</span
                  >
                  <template v-if="cumulativePercent(row) !== null">
                    <div class="h-2.5 flex-1 overflow-hidden rounded bg-gray-200">
                      <div
                        :class="[
                          'h-full',
                          (cumulativePercent(row) ?? 0) > 100 ? 'bg-orange-300' : 'bg-blue-300',
                        ]"
                        :style="{ width: `${Math.min(100, cumulativePercent(row) ?? 0)}%` }"
                      ></div>
                    </div>
                    <span class="w-10 text-right text-xs font-semibold tabular-nums"
                      >{{ cumulativePercent(row) }} %</span
                    >
                  </template>
                  <span v-else class="text-xs text-gray-500">pas de dû</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <details v-if="report.idle.length" class="text-sm text-gray-600">
        <summary class="cursor-pointer">
          {{ report.idle.length }} enseignant{{ report.idle.length > 1 ? 's' : '' }} sans cours
          cette semaine
        </summary>
        <p class="mt-1">{{ report.idle.map((t) => `${t.firstName} ${t.lastName}`).join(', ') }}.</p>
      </details>
    </template>
  </section>
</template>
