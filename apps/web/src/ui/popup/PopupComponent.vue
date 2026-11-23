<script setup lang="ts">
import { computed, useId } from 'vue';
import IconButton from '@/ui/IconButton.vue';
import { themeColors } from '@/css/theme';
import { useDialogEscape } from './dialogStack';

const props = defineProps<{
  title: string;
  show?: boolean;
}>();

const emit = defineEmits(['close']);

// Fenêtre de la maquette : titre relié à la fenêtre pour les lecteurs d'écran, Échap ferme
// comme la croix (même événement « close », donc même confirmation éventuelle).
const titleId = useId();
useDialogEscape(
  computed(() => props.show === undefined || props.show),
  () => emit('close'),
);
</script>

<template>
  <div
    v-if="props.show === undefined || props.show === true"
    class="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-[9999] p-3"
  >
    <div
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      class="rounded-card bg-white shadow-pop flex flex-col w-[92vw] max-w-4xl max-h-[85vh] overflow-hidden"
    >
      <div class="flex justify-between gap-6 items-center border-b border-slate-200 px-5 py-3.5">
        <h1 :id="titleId" class="text-lg font-bold text-ink">{{ title }}</h1>
        <IconButton
          icon-class="X"
          :bg-color="themeColors.danger.DEFAULT"
          icon-color="white"
          small
          aria-label="Fermer"
          title="Fermer"
          class="hover:brightness-75"
          @click="emit('close')"
        />
      </div>
      <div class="flex-1 overflow-y-auto px-5 py-4">
        <slot />
      </div>
    </div>
  </div>
</template>
