<script setup lang="ts">
import { useAutoDismiss } from '@/composables/useAutoDismiss';

/**
 * Message bref en bas de l'écran, avec une action facultative (« Annuler »). Il disparaît seul, sauf
 * tant que la souris est dessus ; l'appelant le recrée (`:key`) pour afficher un nouveau message.
 */
const props = withDefaults(
  defineProps<{ message: string; actionLabel?: string; durationMs?: number }>(),
  { actionLabel: undefined, durationMs: 8000 },
);
const emit = defineEmits<{ action: []; dismiss: [] }>();

const { hold, release } = useAutoDismiss(props.durationMs, () => emit('dismiss'));
</script>

<template>
  <Teleport to="body">
    <div
      role="status"
      aria-live="polite"
      class="fixed bottom-5 left-1/2 z-[70] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-4 rounded-ctl bg-ink px-5 py-3 text-base text-white shadow-pop"
      @mouseenter="hold"
      @mouseleave="release"
      @focusin="hold"
      @focusout="release"
    >
      <span>{{ message }}</span>
      <button
        v-if="actionLabel"
        type="button"
        class="font-bold text-brand-line hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        @click="emit('action')"
      >
        {{ actionLabel }}
      </button>
    </div>
  </Teleport>
</template>
