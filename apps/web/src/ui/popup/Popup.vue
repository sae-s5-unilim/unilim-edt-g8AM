<script setup lang="ts">
import { computed, useId } from 'vue';
import IconButton from '@/ui/IconButton.vue';
import { themeColors } from '@/css/theme';
import { useDialogEscape } from './dialogStack';

const props = defineProps<{
  show: boolean;
  title: string;
  customClass?: string;
}>();

const emit = defineEmits(['close']);

// Même habillage que PopupComponent ; Échap ferme comme la croix.
const titleId = useId();
useDialogEscape(
  computed(() => props.show),
  () => emit('close'),
);
</script>

<template>
  <div
    v-if="show"
    class="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-3 py-5"
  >
    <div
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      :class="[
        'max-h-full rounded-card bg-white shadow-pop flex flex-col w-full overflow-hidden',
        customClass || 'max-w-[400px]',
      ]"
    >
      <!-- En-tête -->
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

      <!-- Contenu -->
      <div class="flex-1 overflow-y-auto px-5 py-4">
        <slot name="content">
          <slot />
        </slot>
      </div>

      <!-- Pied -->
      <div v-if="$slots.footer" class="border-t border-slate-200 px-5 py-3">
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>
