<!--
/**
 * @component Filter
 * @description Sélecteur discret (maquette) : la valeur entre deux chevrons précédent/suivant.
 *
 * @example Avec bordure
 * <Filter
 *   :selected-item-name="selectedYear"
 *   has-border
 *   label="Année"
 *   @previous="handlePrevious"
 *   @next="handleNext"
 * />
 */
-->
<script setup lang="ts">
import Icon from '@/ui/Icon.vue';

const emit = defineEmits(['previous', 'next']);

const props = defineProps<{
  selectedItemName: string;
  hasBorder: boolean;
  /** Ce que la valeur désigne (« Année »…), lu par les lecteurs d'écran. */
  label?: string;
}>();

const arrowClass =
  'flex h-full w-[34px] flex-none items-center justify-center text-ink-muted hover:bg-slate-100 hover:text-ink first:rounded-l-[7px] last:rounded-r-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500';
</script>

<template>
  <div
    role="group"
    :aria-label="props.label"
    :class="[
      'inline-flex h-9 items-center justify-between',
      { 'rounded-ctl border border-slate-300 bg-white': props.hasBorder },
    ]"
  >
    <button type="button" :class="arrowClass" aria-label="Précédent" @click="emit('previous')">
      <Icon name="ChevronLeft" :size="16" color="currentColor" />
    </button>
    <p class="min-w-24 flex-1 px-1.5 text-center text-[13.5px] font-semibold text-ink">
      {{ selectedItemName }}
    </p>
    <button type="button" :class="arrowClass" aria-label="Suivant" @click="emit('next')">
      <Icon name="ChevronRight" :size="16" color="currentColor" />
    </button>
  </div>
</template>
