<!--
/**
 * @component Filter
 * @description Composant de filtrage permettant de naviguer entre différentes valeurs avec des boutons précédent/suivant
 * 
 * @example Avec bordure
 * <Filter 
 *   :items="['Semestre 1', 'Semestre 2', 'Semestre 3']"
 *   hasBorder
 *   @change="handleFilterChange"
 * />
 * 
 * @example Sans bordure
 * <Filter 
 *   :items="['2023', '2024', '2025']"
 *   @change="handleFilterChange"
 * />
 */
-->
<script setup lang="ts">
import IconButton from '@/ui/IconButton.vue';
import { themeColors } from '@/css/theme';

const emit = defineEmits(['previous', 'next']);

const props = defineProps<{
  selectedItemName: string;
  hasBorder: boolean;
}>();
</script>

<template>
  <div
    :class="[
      'flex items-center justify-between gap-2',
      { 'border border-slate-300 rounded-ctl p-1 bg-white': props.hasBorder },
    ]"
  >
    <IconButton
      icon-class="ChevronLeft"
      :bg-color="themeColors.brand.DEFAULT"
      small
      aria-label="Précédent"
      @click="emit('previous')"
    />
    <p class="text-sm font-semibold text-ink">{{ selectedItemName }}</p>
    <IconButton
      icon-class="ChevronRight"
      :bg-color="themeColors.brand.DEFAULT"
      small
      aria-label="Suivant"
      @click="emit('next')"
    />
  </div>
</template>
