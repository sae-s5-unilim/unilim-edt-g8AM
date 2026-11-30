<script setup lang="ts">
import { computed, useId } from 'vue';
import { extraTimeFieldError, formatMinutes, shownDuration } from './extraTime';

/**
 * Tiers temps d'une évaluation : compris dans la durée du cours ou ajouté. La durée qui en découle
 * (sans tiers temps s'il est compris, avec tiers temps s'il est ajouté) est calculée et seulement
 * affichée. Une durée saisie à la main avant que la fenêtre ne le permette plus s'affiche, avec de
 * quoi revenir au calcul.
 */
const props = defineProps<{
  /** Durée du cours en minutes ; 0 tant que les heures ne sont pas saisies. */
  durationMinutes: number;
  disabled?: boolean;
}>();

const included = defineModel<boolean>('included', { required: true });
const minutes = defineModel<number | null>('minutes', { required: true });

const labelId = useId();

const hasDuration = computed(() => props.durationMinutes > 0);
const shown = computed(() =>
  hasDuration.value ? shownDuration(props.durationMinutes, included.value, minutes.value) : 0,
);
const shownLabel = computed(() => (included.value ? 'Sans tiers temps' : 'Avec tiers temps'));

const error = computed(() =>
  hasDuration.value
    ? extraTimeFieldError(props.durationMinutes, included.value, minutes.value)
    : null,
);

const choose = (value: boolean) => {
  if (props.disabled || included.value === value) {
    return;
  }
  included.value = value;
  minutes.value = null;
};
</script>

<template>
  <div class="flex flex-col gap-2" role="group" :aria-labelledby="labelId">
    <span :id="labelId" class="text-sm font-medium text-gray-700">Tiers temps</span>
    <div class="inline-flex self-start overflow-hidden rounded-ctl border border-slate-300">
      <button
        v-for="[value, label, detail] in [
          [true, 'Inclus', 'compris dans la durée'],
          [false, 'Exclu', 's’ajoute à la durée'],
        ] as const"
        :key="label"
        type="button"
        :aria-pressed="included === value"
        :disabled="disabled"
        :class="[
          'flex flex-col items-start px-3 py-1.5 text-left text-sm font-semibold first:border-r first:border-slate-300 disabled:cursor-not-allowed disabled:opacity-60',
          included === value ? 'bg-brand text-brand-ink' : 'bg-white text-ink hover:bg-slate-50',
        ]"
        @click="choose(value)"
      >
        <span>{{ label }}</span>
        <span class="text-xs font-medium text-ink-muted">{{ detail }}</span>
      </button>
    </div>

    <p v-if="hasDuration" class="text-sm text-gray-700">
      {{ shownLabel }} :
      <span class="font-semibold tabular-nums">{{ formatMinutes(shown) }}</span>
    </p>

    <div
      v-if="hasDuration && minutes !== null"
      class="flex flex-wrap items-center justify-between gap-2"
    >
      <p v-if="error" class="text-xs text-rose-600">{{ error }}</p>
      <p v-else class="text-xs text-ink-muted">Saisie à la main.</p>
      <button v-if="!disabled" type="button" class="btn btn-ghost btn-sm" @click="minutes = null">
        Revenir au calcul
      </button>
    </div>
  </div>
</template>
