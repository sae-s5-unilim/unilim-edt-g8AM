<template>
  <!-- Bouton d'en-tête de colonne : libellé puis deux petits triangles empilés (▲ ▼). -->
  <button
    type="button"
    class="inline-flex items-center gap-1 rounded-sm text-xs font-semibold uppercase tracking-wider text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
  >
    {{ label }}
    <span class="flex flex-col text-[8px] leading-[8px]" aria-hidden="true">
      <span :class="direction === 'asc' ? 'text-ink' : 'text-slate-300'">▲</span>
      <span :class="direction === 'desc' ? 'text-ink' : 'text-slate-300'">▼</span>
    </span>
  </button>
</template>

<script setup lang="ts">
import type { SortDirection } from './userFilters';

defineProps<{
  label: string;
  /** Sens du tri actif sur cette colonne, `null` si la colonne n'est pas triée. */
  direction: SortDirection | null;
}>();
</script>
