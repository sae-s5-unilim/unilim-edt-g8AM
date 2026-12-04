<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { TeacherYearService, YearService } from '@unilim-edt/shared';
import {
  activeAdjustments,
  adjustmentMeta,
  adjustmentTotal,
  signedHours,
} from '@/features/teachers/serviceAdjustments';
import {
  formatHours,
  serviceSummary,
  sharePercent,
  teachingCode,
  weekRanges,
  weekRows,
} from './serviceRows';

/**
 * Service d'un enseignant, par ressource et par semaine. Sert de panneau de détail dans la
 * page Service, et de page entière pour l'enseignant connecté.
 */
const props = withDefaults(
  defineProps<{
    teacher: TeacherYearService;
    yearWeeks: YearService['weeks'];
    initialTab?: 'teachings' | 'weeks';
    /** Semaine mise en avant (celle du compte rendu affiché). */
    highlightedWeekId?: number | null;
    /** Propose « Voir la ressource » (page Service, administrateur ou responsable). */
    canOpenTeaching?: boolean;
  }>(),
  { initialTab: 'teachings', highlightedWeekId: null, canOpenTeaching: false },
);
const emit = defineEmits<{ openTeaching: [teachingId: number] }>();

const tab = ref(props.initialTab);
watch(
  () => props.initialTab,
  (value) => (tab.value = value),
);

const rows = computed(() => weekRows(props.teacher, props.yearWeeks));
const summary = computed(() => serviceSummary(props.teacher, rows.value));
const over = computed(() => (props.teacher.extraHours ?? 0) > 0);
/** Ajustements qui comptent dans les heures dues (les supprimés restent dans la fenêtre d'enseignant). */
const adjustments = computed(() => activeAdjustments(props.teacher.adjustments));
const adjustmentsTotal = computed(() => adjustmentTotal(props.teacher.adjustments));
const titleOf = computed(
  () => new Map(props.teacher.teachings.map((t) => [t.teachingId, t.title] as const)),
);
const maxWeek = computed(() => Math.max(4, ...rows.value.map((row) => row.equivalentTd)));
const busyRows = computed(() => rows.value.filter((row) => row.equivalentTd > 0));
const emptyWeeks = computed(() =>
  rows.value.filter((row) => row.equivalentTd === 0).map((row) => row.weekNumber),
);
/** « TD 12 h », ou « CM, TD (volume du programme) » quand aucune heure n'est fixée pour le type. */
function plannedLabel(planned: TeacherYearService['teachings'][number]['planned']): string {
  const label = (type: string): string => (type === 'SAE' ? 'SAÉ' : type);
  const fixed = planned
    .filter((p) => p.hours !== null)
    .map((p) => `${label(p.courseType)} ${formatHours(p.hours ?? 0)} h`);
  const whole = planned.filter((p) => p.hours === null).map((p) => label(p.courseType));
  return [...fixed, ...(whole.length ? [`${whole.join(', ')} (volume du programme)`] : [])].join(
    ' · ',
  );
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="grid grid-cols-3 gap-2">
      <div class="rounded-lg border border-gray-200 bg-white p-3">
        <p class="text-xs font-semibold text-gray-500">Réalisé (éq. TD)</p>
        <p class="text-xl font-bold text-gray-900">
          {{ formatHours(teacher.serviceEquivalentTd) }} <span class="text-xs font-normal">h</span>
        </p>
      </div>
      <div class="rounded-lg border border-gray-200 bg-white p-3">
        <p class="text-xs font-semibold text-gray-500">Service dû</p>
        <p class="text-xl font-bold text-gray-900">
          <template v-if="teacher.dueHours !== null"
            >{{ formatHours(teacher.dueHours) }}
            <span class="text-xs font-normal">h</span></template
          >
          <template v-else>—</template>
        </p>
        <p v-if="adjustmentsTotal !== 0" class="text-xs text-gray-500">
          {{ formatHours(teacher.category?.dueHours ?? 0) }} h
          {{ adjustmentsTotal > 0 ? '+' : '−' }} {{ formatHours(Math.abs(adjustmentsTotal)) }} h
          d’ajustements
        </p>
      </div>
      <div class="rounded-lg border border-gray-200 bg-white p-3">
        <p class="text-xs font-semibold text-gray-500">Ressources</p>
        <p class="text-xl font-bold text-gray-900">{{ teacher.teachings.length }}</p>
      </div>
    </div>

    <p
      :class="[
        'rounded-md border px-3 py-2 text-sm',
        over
          ? 'border-orange-200 bg-orange-50 text-orange-900'
          : 'border-green-200 bg-green-50 text-green-900',
      ]"
    >
      {{ summary }}
    </p>

    <section
      v-if="adjustments.length"
      aria-label="Ajustements de l’année"
      class="flex flex-col gap-2"
    >
      <p class="text-sm font-semibold text-gray-900">Ajustements de l’année</p>
      <ul class="flex flex-col gap-1.5">
        <li
          v-for="adjustment in adjustments"
          :key="adjustment.id"
          class="flex gap-3 rounded-md border border-gray-200 bg-white px-3 py-2 text-sm"
        >
          <span
            :class="[
              'w-16 shrink-0 font-bold tabular-nums',
              adjustment.hours > 0 ? 'text-emerald-700' : 'text-red-700',
            ]"
            >{{ signedHours(adjustment.hours) }}</span
          >
          <span class="min-w-0 flex-1 text-gray-900">
            {{ adjustment.comment }}
            <span class="block text-xs text-gray-500">{{
              adjustmentMeta(adjustment.author, adjustment.createdAt)
            }}</span>
          </span>
        </li>
      </ul>
    </section>

    <div class="inline-flex self-start rounded-md border border-gray-300 p-0.5" role="tablist">
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'teachings'"
        :class="[
          'rounded px-3 py-1.5 text-sm font-semibold',
          tab === 'teachings' ? 'bg-pink-100 text-gray-900' : 'text-gray-600',
        ]"
        @click="tab = 'teachings'"
      >
        Par ressource
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'weeks'"
        :class="[
          'rounded px-3 py-1.5 text-sm font-semibold',
          tab === 'weeks' ? 'bg-pink-100 text-gray-900' : 'text-gray-600',
        ]"
        @click="tab = 'weeks'"
      >
        Par semaine
      </button>
    </div>

    <div v-if="tab === 'teachings'" role="tabpanel" class="overflow-x-auto">
      <p v-if="teacher.teachings.length === 0" class="text-sm text-gray-500">
        Aucune ressource cette année.
      </p>
      <table v-else class="min-w-full text-sm" aria-label="Service par ressource">
        <thead class="text-xs uppercase tracking-wide text-gray-500">
          <tr class="border-b border-gray-200">
            <th scope="col" class="py-2 pr-2 text-left">Ressource</th>
            <th scope="col" class="px-2 py-2 text-right">CM</th>
            <th scope="col" class="px-2 py-2 text-right">TD</th>
            <th scope="col" class="px-2 py-2 text-right">TP / SAÉ</th>
            <th scope="col" class="px-2 py-2 text-right">Éq. TD</th>
            <th scope="col" class="pl-2 py-2 text-right">Part</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-for="t in teacher.teachings" :key="t.teachingId" class="align-top">
            <td class="py-2 pr-2">
              <p>
                <span class="font-semibold text-gray-900">{{ teachingCode(t.title) }}</span>
                <span v-if="t.promotions.length" class="ml-1 text-xs text-gray-500">{{
                  t.promotions.join(', ')
                }}</span>
              </p>
              <p class="text-xs text-gray-600">{{ t.title }}</p>
              <p v-if="t.planned.length" class="text-xs text-gray-600">
                Prévu : {{ plannedLabel(t.planned) }}
              </p>
              <p class="text-xs text-gray-600">
                <template v-if="t.otherTeachers.length"
                  >Avec
                  {{
                    t.otherTeachers.map((o) => `${o.firstName} ${o.lastName}`).join(', ')
                  }}</template
                >
                <template v-else>Seul·e sur cette ressource</template>
              </p>
              <button
                v-if="canOpenTeaching"
                type="button"
                class="mt-0.5 text-xs font-semibold text-violet-700 underline"
                @click="emit('openTeaching', t.teachingId)"
              >
                Voir la ressource
              </button>
            </td>
            <td class="px-2 py-2 text-right tabular-nums">{{ formatHours(t.hours.CM) }}</td>
            <td class="px-2 py-2 text-right tabular-nums">{{ formatHours(t.hours.TD) }}</td>
            <td class="px-2 py-2 text-right tabular-nums">
              {{ formatHours(t.hours.TP + t.hours.SAE) }}
            </td>
            <td class="px-2 py-2 text-right font-semibold tabular-nums">
              {{ formatHours(t.hours.equivalentTd) }}
            </td>
            <td class="pl-2 py-2 text-right whitespace-nowrap tabular-nums">
              {{ sharePercent(teacher, t.hours.equivalentTd) }} %
            </td>
          </tr>
          <tr class="border-t-2 border-gray-300 font-semibold">
            <td class="py-2 pr-2">
              Total · {{ teacher.teachings.length }} ressource{{
                teacher.teachings.length > 1 ? 's' : ''
              }}
            </td>
            <td class="px-2 py-2 text-right tabular-nums">{{ formatHours(teacher.hours.CM) }}</td>
            <td class="px-2 py-2 text-right tabular-nums">{{ formatHours(teacher.hours.TD) }}</td>
            <td class="px-2 py-2 text-right tabular-nums">
              {{ formatHours(teacher.hours.TP + teacher.hours.SAE) }}
            </td>
            <td class="px-2 py-2 text-right tabular-nums">
              {{ formatHours(teacher.hours.equivalentTd) }}
            </td>
            <td class="pl-2 py-2"></td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-else role="tabpanel" class="flex flex-col gap-3">
      <div
        class="flex h-24 items-end gap-px border-b border-gray-200"
        role="img"
        :aria-label="`Heures équivalent TD de ${teacher.firstName} ${teacher.lastName}, semaine par semaine`"
      >
        <span
          v-for="row in rows"
          :key="row.weekId"
          :class="[
            'flex-1 rounded-t-sm',
            row.weekId === highlightedWeekId ? 'bg-blue-500' : 'bg-blue-200',
          ]"
          :style="{ height: `${(row.equivalentTd / maxWeek) * 100}%`, minHeight: '1px' }"
          :title="`${row.weekName} : ${formatHours(row.equivalentTd)} h`"
        ></span>
      </div>
      <div class="flex justify-between text-xs text-gray-500">
        <span>{{ rows[0]?.weekName }}</span
        ><span>{{ rows.at(-1)?.weekName }}</span>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full text-sm" aria-label="Service par semaine">
          <thead class="text-xs uppercase tracking-wide text-gray-500">
            <tr class="border-b border-gray-200">
              <th scope="col" class="py-2 pr-2 text-left">Semaine</th>
              <th scope="col" class="px-2 py-2 text-left">Ressources</th>
              <th scope="col" class="px-2 py-2 text-right">Éq. TD</th>
              <th scope="col" class="pl-2 py-2 text-right">Cumul</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr
              v-for="row in busyRows"
              :key="row.weekId"
              :class="row.weekId === highlightedWeekId ? 'bg-yellow-50' : ''"
            >
              <td class="py-2 pr-2 whitespace-nowrap font-semibold">{{ row.weekName }}</td>
              <td class="px-2 py-2">
                <div class="flex flex-wrap gap-1">
                  <span
                    v-for="t in row.teachings"
                    :key="t.teachingId"
                    class="rounded bg-violet-100 px-1.5 py-0.5 text-xs font-semibold text-violet-900"
                    :title="titleOf.get(t.teachingId)"
                    >{{ teachingCode(titleOf.get(t.teachingId) ?? '') }} ·
                    {{ formatHours(t.equivalentTd) }} h</span
                  >
                </div>
              </td>
              <td class="px-2 py-2 text-right font-semibold tabular-nums">
                {{ formatHours(row.equivalentTd) }}
              </td>
              <td class="pl-2 py-2 text-right whitespace-nowrap tabular-nums">
                {{ formatHours(row.cumulative) }} h
                <span
                  v-if="row.crossesDue"
                  class="ml-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800"
                  >dépasse le dû</span
                >
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="busyRows.length === 0" class="text-sm text-gray-500">
        Aucun cours placé cette année.
      </p>
      <p v-else-if="emptyWeeks.length" class="text-xs text-gray-500">
        Sans cours : semaine{{ emptyWeeks.length > 1 ? 's' : '' }} {{ weekRanges(emptyWeeks) }}.
      </p>
    </div>
  </div>
</template>
