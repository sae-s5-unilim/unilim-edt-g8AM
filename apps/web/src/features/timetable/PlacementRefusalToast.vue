<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { TriangleAlert, X } from 'lucide-vue-next';
import type { PlacementRefusal } from './placementRefusal';

/**
 * Message en bas de l'écran quand un cours ne peut pas aller là où on l'a lâché : ce qui lui
 * arrive, puis chaque règle enfreinte. Il disparaît seul, à la croix ou par Échap ; l'appelant le
 * recrée (`:key`) pour un nouveau refus.
 */
const props = withDefaults(defineProps<{ refusal: PlacementRefusal; durationMs?: number }>(), {
  durationMs: 10000,
});
const emit = defineEmits<{ dismiss: [] }>();

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') emit('dismiss');
};

let timer: ReturnType<typeof setTimeout> | undefined;
onMounted(() => {
  timer = setTimeout(() => emit('dismiss'), props.durationMs);
  document.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  document.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div
      role="alert"
      class="fixed bottom-5 left-1/2 z-[70] flex w-[min(560px,calc(100vw-32px))] -translate-x-1/2 items-start gap-2.5 rounded-ctl bg-ink px-4 py-3 text-sm text-white shadow-pop"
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
