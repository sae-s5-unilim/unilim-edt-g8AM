<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatShare, statsTotal, type StatRow } from './statsRows';

/**
 * Carte de graphique de la page Statistiques (maquette, #404) : le graphique, ou le même contenu
 * en tableau (accessible, copiable). Le graphique est fourni par la page.
 */
const props = withDefaults(
  defineProps<{ title: string; rows: StatRow[]; labelHeader?: string; tall?: boolean }>(),
  { labelHeader: 'Libellé', tall: false },
);

const view = ref<'chart' | 'table'>('chart');
const total = computed(() => statsTotal(props.rows));
</script>

<template>
  <section
    :class="['card flex flex-col gap-3 p-5', tall ? 'h-[30rem]' : 'h-96']"
    :aria-label="title"
  >
    <header class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-base font-bold text-ink">{{ title }}</h3>
      <div
        class="inline-flex rounded-ctl border border-slate-300 p-0.5"
        role="group"
        aria-label="Affichage"
      >
        <button
          v-for="[key, label] in [
            ['chart', 'Graphique'],
            ['table', 'Tableau'],
          ] as const"
          :key="key"
          type="button"
          :aria-pressed="view === key"
          :class="[
            'rounded px-2.5 py-1 text-xs font-semibold',
            view === key ? 'bg-brand text-ink ring-1 ring-ink' : 'text-ink-muted',
          ]"
          @click="view = key"
        >
          {{ label }}
        </button>
      </div>
    </header>
    <p v-if="rows.length === 0" class="m-auto text-sm text-ink-muted">Aucune donnée.</p>
    <div v-else-if="view === 'chart'" class="relative min-h-0 flex-1">
      <slot />
    </div>
    <div v-else class="min-h-0 flex-1 overflow-y-auto">
      <table class="w-full text-sm" :aria-label="title">
        <thead class="text-xs uppercase tracking-wide text-ink-muted">
          <tr class="border-b border-slate-200">
            <th scope="col" class="py-1.5 text-left">{{ labelHeader }}</th>
            <th scope="col" class="py-1.5 text-right">Heures</th>
            <th scope="col" class="py-1.5 text-right">Part</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="row in rows" :key="row.label">
            <td class="py-1.5">{{ row.label }}</td>
            <td class="py-1.5 text-right tabular-nums">
              {{ row.total_hours.toLocaleString('fr-FR') }}
            </td>
            <td class="py-1.5 text-right tabular-nums">
              {{ formatShare(row.total_hours, total) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
