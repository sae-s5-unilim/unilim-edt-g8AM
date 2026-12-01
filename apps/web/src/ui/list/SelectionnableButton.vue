<script setup lang="ts">
defineProps<{
  name: string;
  /** Ligne d'information sous le nom (maquette). */
  detail?: string;
  /** Courte mention à côté du nom (« Toute l'année »). */
  badge?: string;
  selected?: boolean;
}>();
</script>

<template>
  <button
    type="button"
    :aria-pressed="selected"
    :class="[
      'selectionnable-button rounded-ctl px-3.5 py-2.5 text-left text-[15px] border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500',
      selected
        ? 'bg-brand-tint border-brand-ink font-semibold'
        : 'bg-white border-slate-200 hover:bg-slate-50',
    ]"
  >
    <p>
      {{ name }}
      <span
        v-if="badge"
        class="ml-1.5 inline-block whitespace-nowrap rounded-full bg-slate-200 px-2 align-[1px] text-xs font-semibold text-ink-muted"
        >{{ badge }}</span
      >
    </p>
    <p v-if="detail" class="mt-0.5 text-[13px] font-normal text-ink-muted">{{ detail }}</p>
  </button>
</template>
