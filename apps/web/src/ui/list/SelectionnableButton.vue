<script setup lang="ts">
defineProps<{
  name: string;
  /** Ligne d'information sous le nom (maquette). */
  detail?: string;
  selected?: boolean;
}>();

defineEmits(['dragstart']);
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
    draggable="true"
    @dragstart="$emit('dragstart', $event)"
  >
    <p>{{ name }}</p>
    <p v-if="detail" class="mt-0.5 text-[13px] font-normal text-ink-muted">{{ detail }}</p>
  </button>
</template>
