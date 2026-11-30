<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { CsvImportResult } from '@unilim-edt/shared';
import { buildCsvImportReport } from './csvImportReport';
import Icon from '@/ui/Icon.vue';

/**
 * Bande affichée à la fin d'un import CSV du prévisionnel quand des cours n'ont pas pu être
 * importés (capacité horaire d'une semaine dépassée) : un cours par ligne, groupés par semaine.
 */
const props = defineProps<{ result: CsvImportResult }>();

defineEmits<{ close: [] }>();

const report = computed(() => buildCsvImportReport(props.result));

// Liste repliée : seuls le titre et les badges restent. Un nouvel import la rouvre.
const collapsed = ref(false);
watch(
  () => props.result,
  () => {
    collapsed.value = false;
  },
);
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
      <button
        type="button"
        class="btn btn-ghost btn-sm ml-auto"
        :aria-expanded="!collapsed"
        aria-controls="csv-import-report-list"
        @click="collapsed = !collapsed"
      >
        {{ collapsed ? 'Afficher la liste' : 'Réduire' }}
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm w-[30px] px-0"
        aria-label="Fermer le bilan de l'import"
        title="Fermer"
        @click="$emit('close')"
      >
        <Icon name="X" :size="16" color="currentColor" aria-hidden="true" />
      </button>
    </div>

    <!-- Liste bornée en hauteur : elle défile quand il y a beaucoup de cours écartés -->
    <div
      v-show="!collapsed"
      id="csv-import-report-list"
      class="mt-3 max-h-72 overflow-y-auto pr-1"
      tabindex="0"
      aria-label="Cours non importés"
    >
      <div v-for="week in report.weeks" :key="week.weekName" class="mt-3 first:mt-0">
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
    </div>
  </section>
</template>
