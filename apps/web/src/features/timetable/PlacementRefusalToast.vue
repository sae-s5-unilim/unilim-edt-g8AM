<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { useAutoDismiss } from '@/composables/useAutoDismiss';
import { TriangleAlert, X } from 'lucide-vue-next';
import type { PlacementRefusal } from './placementRefusal';

/**
 * Message en bas de l'écran quand un cours ne peut pas aller là où on l'a lâché : ce qui lui
 * arrive, puis chaque règle enfreinte. Il disparaît seul (sauf tant que la souris est
 * dessus), à la croix ou par Échap ; l'appelant le recrée (`:key`) pour un nouveau refus.
 */
const props = withDefaults(defineProps<{ refusal: PlacementRefusal; durationMs?: number }>(), {
  durationMs: 10000,
});
const emit = defineEmits<{ dismiss: [] }>();

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') emit('dismiss');
};

const { hold, release } = useAutoDismiss(props.durationMs, () => emit('dismiss'));
onMounted(() => document.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Teleport to="body">
    <div
      role="alert"
      class="fixed bottom-5 left-1/2 z-[70] flex w-[min(560px,calc(100vw-32px))] -translate-x-1/2 items-start gap-2.5 rounded-ctl bg-ink px-5 py-3.5 text-base text-white shadow-pop"
      @mouseenter="hold"
      @mouseleave="release"
      @focusin="hold"
      @focusout="release"
    >
      <TriangleAlert :size="18" class="mt-0.5 shrink-0 text-red-300" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <p class="font-bold">{{ refusal.title }}</p>
        <ul class="mt-1 list-disc space-y-0.5 pl-4 text-slate-200">
          <li v-for="(reason, index) in refusal.reasons" :key="index">{{ reason }}</li>
        </ul>
      </div>
      <button
        type="button"
        class="shrink-0 rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        aria-label="Fermer le message"
        @click="emit('dismiss')"
      >
        <X :size="16" aria-hidden="true" />
      </button>
    </div>
  </Teleport>
</template>
