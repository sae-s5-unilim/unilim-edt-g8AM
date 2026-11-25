<script setup lang="ts">
import { computed } from 'vue';
import type { CsvImportResult } from '@unilim-edt/shared';
import { buildCsvImportReport } from './csvImportReport';

/**
 * Bande affichée à la fin d'un import CSV du prévisionnel quand des cours n'ont pas pu être
 * importés (capacité horaire d'une semaine dépassée) : un cours par ligne, groupés par semaine.
 */
const props = defineProps<{ result: CsvImportResult }>();

defineEmits<{ close: [] }>();

const report = computed(() => buildCsvImportReport(props.result));
</script>

<template>
  <section
    v-if="report"
    class="border-b border-amber-200 bg-amber-50 px-6 py-4 text-sm text-ink"
    aria-labelledby="csv-import-report-title"
  >
    <div class="flex flex-wrap items-center gap-2">
      <h2 id="csv-import-report-title" class="text-base font-semibold text-ink">
        {{ report.title }}
      </h2>
      <span
        class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
      >
        {{ report.importedBadge }}
      </span>
      <span
        class="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900"
      >
        {{ report.skippedBadge }}
      </span>
      <button type="button" class="btn btn-ghost btn-sm ml-auto" @click="$emit('close')">
        Fermer
      </button>
    </div>

    <div v-for="week in report.weeks" :key="week.weekName" class="mt-3">
      <h3 class="mb-1 font-semibold text-ink">Semaine {{ week.weekName }}</h3>
      <ul
        class="flex flex-col divide-y divide-amber-200 rounded-card border border-amber-200 bg-white/70"
      >
        <li v-for="row in week.rows" :key="row.key" class="px-3 py-2">
          <p class="font-semibold text-ink">{{ row.label }}</p>
          <p class="text-ink">{{ row.detail }}</p>
          <p class="text-amber-800">{{ row.reason }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>
