<script setup lang="ts">
import { computed, useId } from 'vue';
import { extraFromShown, extraTimeFieldError, formatMinutes, shownDuration } from './extraTime';

/**
 * Tiers temps d'une évaluation : compris dans la durée du cours ou ajouté. Compris, la durée des
 * étudiants sans tiers temps est seulement affichée : la changer ne modifierait pas la réservation.
 * Ajouté, la durée avec tiers temps est proposée par le calcul et modifiable à la main.
 */
const props = defineProps<{
  /** Durée du cours en minutes ; 0 tant que les heures ne sont pas saisies. */
  durationMinutes: number;
  disabled?: boolean;
}>();

const included = defineModel<boolean>('included', { required: true });
const minutes = defineModel<number | null>('minutes', { required: true });

const labelId = useId();
const hoursInputId = useId();
const minutesInputId = useId();
const errorId = useId();

const hasDuration = computed(() => props.durationMinutes > 0);
const shown = computed(() =>
  hasDuration.value ? shownDuration(props.durationMinutes, included.value, minutes.value) : 0,
);
const shownHours = computed(() => Math.floor(Math.max(0, shown.value) / 60));
const shownRest = computed(() => Math.max(0, shown.value) % 60);
const fieldLabel = computed(() =>
  included.value ? 'Durée sans tiers temps' : 'Durée avec tiers temps',
);

const error = computed(() =>
  hasDuration.value
    ? extraTimeFieldError(props.durationMinutes, included.value, minutes.value)
    : null,
);

const hint = computed(() => {
  const duration = formatMinutes(props.durationMinutes);
  if (minutes.value !== null) {
    return 'Saisie à la main.';
  }
  return included.value
    ? `Calculée : trois quarts de ${duration}, à la minute inférieure.`
    : `Calculée : ${duration} plus un tiers.`;
});

const choose = (value: boolean) => {
  if (props.disabled || included.value === value) {
    return;
  }
  included.value = value;
  minutes.value = null;
};

const readNumber = (event: Event): number => {
  const value = Number.parseInt((event.target as HTMLInputElement).value, 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

const setShown = (hours: number, rest: number) => {
  minutes.value = extraFromShown(props.durationMinutes, included.value, hours * 60 + rest);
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

    <p v-if="hasDuration && included" class="text-sm text-gray-700">
      Sans tiers temps :
      <span class="font-semibold tabular-nums">{{ formatMinutes(shown) }}</span>
    </p>

    <div v-else-if="hasDuration" class="flex flex-wrap items-center justify-between gap-2">
      <span class="text-sm text-gray-700">{{ fieldLabel }}</span>
      <div class="flex items-center gap-1.5 text-sm text-ink-muted">
        <input
          :id="hoursInputId"
          type="number"
          min="0"
          max="12"
          :value="shownHours"
          :disabled="disabled"
          :aria-label="`${fieldLabel}, heures`"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? errorId : undefined"
          class="w-16 rounded-md border border-gray-300 px-2 py-1.5 tabular-nums"
          @change="setShown(readNumber($event), shownRest)"
        />
        <label :for="hoursInputId">h</label>
        <input
          :id="minutesInputId"
          type="number"
          min="0"
          max="59"
          :value="shownRest"
          :disabled="disabled"
          :aria-label="`${fieldLabel}, minutes`"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? errorId : undefined"
          class="w-16 rounded-md border border-gray-300 px-2 py-1.5 tabular-nums"
          @change="setShown(shownHours, Math.min(59, readNumber($event)))"
        />
        <label :for="minutesInputId">min</label>
      </div>
    </div>

    <div
      v-if="hasDuration && (!included || minutes !== null)"
      class="flex flex-wrap items-center justify-between gap-2"
    >
      <p v-if="error" :id="errorId" class="text-xs text-rose-600">{{ error }}</p>
      <p v-else class="text-xs text-ink-muted">{{ hint }}</p>
      <button
        v-if="minutes !== null && !disabled"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="minutes = null"
      >
        Revenir au calcul
      </button>
    </div>
  </div>
</template>
