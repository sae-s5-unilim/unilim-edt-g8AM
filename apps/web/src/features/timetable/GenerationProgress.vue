<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { GraduationCap } from 'lucide-vue-next';
import {
  promoTimeLabel,
  runningPromoLine,
  type PromoGenerationProgress,
} from './generationProgress';

// Écran affiché à la place de la grille pendant une génération : une petite semaine qui se
// remplit (une illustration, pas les vrais cours), la barre et une carte par promotion.
const props = defineProps<{
  promos: PromoGenerationProgress[];
  regenerating: boolean;
  completed: number;
  total: number;
}>();

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'];
const HOURS = ['8h', '10h', '13h30', '15h30'];
const CLASSES = {
  CM: 'bg-course-cm border-course-cm-bar',
  TD: 'bg-course-td border-course-td-bar',
  TP: 'bg-course-tp border-course-tp-bar',
  SAÉ: 'bg-course-sae border-course-sae-bar',
} as const;
type IllustrationType = keyof typeof CLASSES;

// Ordre dans lequel les cases se remplissent, et le type de cours de chacune
const FILL: ReadonlyArray<[number, IllustrationType]> = [
  [0, 'CM'],
  [6, 'TD'],
  [12, 'CM'],
  [3, 'CM'],
  [9, 'TD'],
  [15, 'TP'],
  [1, 'CM'],
  [18, 'TD'],
  [7, 'TP'],
  [13, 'TD'],
  [4, 'SAÉ'],
  [10, 'CM'],
  [16, 'TD'],
  [2, 'TP'],
  [19, 'CM'],
  [8, 'TD'],
];
const STEP_MS = 700;
const PAUSE_STEPS = 3;

const step = ref(0);
const now = ref(Date.now());
let stepTimer: ReturnType<typeof setInterval> | null = null;
let clockTimer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  stepTimer = setInterval(() => {
    step.value = (step.value + 1) % (FILL.length + PAUSE_STEPS);
  }, STEP_MS);
  clockTimer = setInterval(() => {
    now.value = Date.now();
  }, 1000);
});

onBeforeUnmount(() => {
  if (stepTimer) clearInterval(stepTimer);
  if (clockTimer) clearInterval(clockTimer);
});

const cells = computed(() => {
  const filled = new Map<number, IllustrationType>(FILL.slice(0, step.value));
  return Array.from({ length: DAYS.length * HOURS.length }, (_, index) => {
    const type = filled.get(index);
    return { index, type, classes: type ? CLASSES[type] : '' };
  });
});

const percent = computed(() => (props.total > 0 ? (props.completed / props.total) * 100 : 0));
const runningLine = computed(() => runningPromoLine(props.promos, now.value));
</script>

<template>
  <div
    class="flex-1 flex flex-col items-center justify-center py-14 px-6 bg-slate-50/80 rounded-xl border border-slate-200 text-center"
  >
    <div
      class="mb-6 overflow-hidden rounded-card border border-slate-200 bg-white px-3 pt-2.5 pb-2"
      aria-hidden="true"
    >
      <div class="mini-week grid gap-[3px]">
        <span class="flex h-7 items-end justify-center text-brand-ink">
          <GraduationCap class="cap h-6 w-6" :stroke-width="1.7" />
        </span>
        <span
          v-for="day in DAYS"
          :key="day"
          class="self-end text-center text-[10.5px] font-bold text-slate-500"
        >
          {{ day }}
        </span>
        <template v-for="(hour, row) in HOURS" :key="hour">
          <span class="pr-1 text-right text-[10px] leading-[22px] text-slate-400">{{ hour }}</span>
          <span
            v-for="cell in cells.slice(row * DAYS.length, (row + 1) * DAYS.length)"
            :key="cell.index"
            class="h-[22px] overflow-hidden rounded-[3px] border text-center text-[9.5px] font-bold leading-5 text-slate-800"
            :class="cell.type ? ['cell-filled', cell.classes] : 'border-dashed border-slate-200'"
          >
            {{ cell.type ?? '' }}
          </span>
        </template>
      </div>
      <p class="mt-1.5 text-[11.5px] text-slate-400">
        Illustration : les vrais cours apparaissent à la fin.
      </p>
    </div>

    <h3 class="text-lg font-bold text-slate-800 mb-1">
      {{
        regenerating
          ? 'Placement des cours en attente en cours…'
          : "Génération de l'emploi du temps en cours…"
      }}
    </h3>
    <p class="text-sm text-slate-500 max-w-md mb-6">
      Les emplois du temps apparaîtront uniquement lorsque toutes les promotions seront traitées.
    </p>

    <div
      class="w-full max-w-md bg-slate-200 rounded-full h-2.5 mb-6 overflow-hidden"
      role="progressbar"
      aria-label="Promotions traitées"
      :aria-valuenow="completed"
      aria-valuemin="0"
      :aria-valuemax="total"
    >
      <div
        class="bg-indigo-600 h-2.5 rounded-full transition-all duration-500 ease-out"
        :style="{ width: `${percent}%` }"
      />
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-lg">
      <div
        v-for="promo in promos"
        :key="promo.id"
        class="flex flex-col items-center gap-0.5 p-3 rounded-lg border text-xs transition-all duration-300"
        :class="{
          'border-emerald-300 bg-emerald-50 text-emerald-900 shadow-xs': promo.status === 'DONE',
          'border-indigo-300 bg-indigo-50 text-indigo-900 shadow-xs': promo.status === 'RUNNING',
          'border-rose-300 bg-rose-50 text-rose-900':
            promo.status === 'FAILED' || promo.status === 'TIMEOUT',
          'border-slate-200 bg-white text-slate-600': promo.status === 'PENDING',
          'border-slate-300 bg-slate-100 text-slate-600': promo.status === 'CANCELLED',
        }"
      >
        <span class="font-bold text-sm mb-1">{{ promo.label }}</span>
        <span
          v-if="promo.status === 'DONE'"
          class="inline-flex items-center gap-1 font-semibold text-emerald-700"
        >
          <span class="h-2 w-2 rounded-full bg-emerald-500" /> Prêt ✓
        </span>
        <span
          v-else-if="promo.status === 'RUNNING'"
          class="inline-flex items-center gap-1 font-semibold text-indigo-700"
        >
          <span class="h-2 w-2 rounded-full bg-indigo-500 animate-ping" /> En calcul…
        </span>
        <span
          v-else-if="promo.status === 'FAILED'"
          class="inline-flex items-center gap-1 font-semibold text-rose-700"
        >
          <span class="h-2 w-2 rounded-full bg-rose-500" /> Échec
        </span>
        <span
          v-else-if="promo.status === 'TIMEOUT'"
          class="inline-flex items-center gap-1 font-semibold text-amber-700"
        >
          <span class="h-2 w-2 rounded-full bg-amber-500" /> Délai dépassé
        </span>
        <span
          v-else-if="promo.status === 'CANCELLED'"
          class="inline-flex items-center gap-1 font-semibold text-slate-500"
        >
          <span class="h-2 w-2 rounded-full bg-slate-400" /> Annulée
        </span>
        <span v-else class="inline-flex items-center gap-1 text-slate-400">
          <span class="h-2 w-2 rounded-full bg-slate-300" /> En attente
        </span>
        <span
          v-if="promoTimeLabel(promo, now)"
          class="text-[11.5px] tabular-nums opacity-90"
          data-testid="promo-time"
        >
          {{ promoTimeLabel(promo, now) }}
        </span>
      </div>
    </div>

    <p class="mt-4 min-h-5 text-[13px] tabular-nums text-indigo-700" aria-live="polite">
      {{ runningLine }}
    </p>

    <!-- Actions de la page sur la génération suivie (annulation) -->
    <slot name="actions" />
  </div>
</template>

<style scoped>
.mini-week {
  grid-template-columns: 40px repeat(5, 54px);
}

.cap {
  transform-origin: 50% 80%;
  animation: hocher 1.4s ease-in-out infinite;
}

.cell-filled {
  animation: tomber 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}

@keyframes hocher {
  0%,
  100% {
    transform: translateY(0) rotate(0);
  }
  40% {
    transform: translateY(-3px) rotate(-10deg);
  }
  70% {
    transform: translateY(0) rotate(4deg);
  }
}

@keyframes tomber {
  from {
    transform: translateY(-10px) scale(0.92);
    opacity: 0;
  }
  to {
    transform: none;
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cap,
  .cell-filled {
    animation: none;
  }
}
</style>
