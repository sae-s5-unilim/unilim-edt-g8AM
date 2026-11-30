<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { GraduationCap } from 'lucide-vue-next';

// Petite volée de chapeaux à la fin d'une génération réussie, du bas de la fenêtre vers le haut,
// sans bloquer les clics. Chaque nouvelle valeur de `play` (au-dessus de 0) la relance.
const props = defineProps<{ play: number }>();

const DURATION_MS = 2400;
const COLORS = ['text-brand-ink', 'text-indigo-600', 'text-teal-700', 'text-slate-800'];
const CAPS = Array.from({ length: 8 }, (_, i) => ({
  key: i,
  color: COLORS[i % COLORS.length],
  style: {
    left: `${8 + i * 11.5}%`,
    '--dx': `${(i % 2 ? 1 : -1) * (14 + ((i * 11) % 40))}px`,
    '--rot': `${140 + ((i * 53) % 160)}deg`,
    '--rise': `${-240 - ((i * 29) % 120)}px`,
    animationDelay: `${((i * 0.12) % 0.6).toFixed(2)}s`,
  },
}));

const visible = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => props.play,
  (play) => {
    if (play <= 0) return;
    if (timer) clearTimeout(timer);
    visible.value = false;
    // Une image plus tard, pour que les animations repartent du début
    requestAnimationFrame(() => {
      visible.value = true;
      timer = setTimeout(() => {
        visible.value = false;
      }, DURATION_MS + 600);
    });
  },
);

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
});
</script>

<template>
  <div v-if="visible" class="cap-burst" aria-hidden="true" data-testid="cap-burst">
    <GraduationCap
      v-for="cap in CAPS"
      :key="cap.key"
      class="cap"
      :class="cap.color"
      :style="cap.style"
      :stroke-width="1.6"
    />
  </div>
</template>

<style scoped>
/* Fixée à la fenêtre : la grille, plus haute que l'écran ou repoussée par le choix des groupes,
   cacherait la volée */
.cap-burst {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 20;
}

.cap {
  position: absolute;
  bottom: -40px;
  width: 30px;
  height: 30px;
  animation: lancer 2.4s ease-out both;
}

@keyframes lancer {
  0% {
    transform: translate(0, 0) rotate(0);
    opacity: 0;
  }
  12% {
    opacity: 1;
  }
  55% {
    transform: translate(var(--dx), var(--rise)) rotate(var(--rot));
    opacity: 1;
  }
  100% {
    transform: translate(calc(var(--dx) * 1.3), -40px) rotate(calc(var(--rot) * 1.6));
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cap-burst {
    display: none;
  }
}
</style>
