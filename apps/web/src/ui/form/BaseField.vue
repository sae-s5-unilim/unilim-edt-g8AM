<script setup lang="ts">
import { computed, getCurrentInstance } from 'vue';

type SlotBindings = {
  controlId: string;
  describedBy?: string;
  hintId?: string;
  errorId?: string;
};

defineSlots<{
  default?: (scope: SlotBindings) => unknown;
}>();

const props = defineProps<{
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  inline?: boolean;
  required?: boolean;
}>();

const uid = getCurrentInstance()?.uid ?? Math.floor(Math.random() * 10000);

const controlId = computed(() => props.id ?? `field-${uid}`);
const hintId = computed(() => (props.hint ? `${controlId.value}-hint` : undefined));
const errorId = computed(() => (props.error ? `${controlId.value}-error` : undefined));
const describedBy = computed(
  () => [hintId.value, errorId.value].filter(Boolean).join(' ') || undefined,
);

const containerClasses = computed(() =>
  props.inline ? 'flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-4' : 'flex flex-col gap-1',
);
</script>

<template>
  <div :class="containerClasses">
    <label v-if="label" :for="controlId" class="text-[13px] font-semibold text-ink">
      {{ label }}
      <span v-if="required" class="text-red-700" aria-hidden="true">*</span>
    </label>
    <div class="flex-1 flex flex-col gap-1">
      <slot
        :control-id="controlId"
        :described-by="describedBy"
        :hint-id="hintId"
        :error-id="errorId"
      />
      <p v-if="hint" :id="hintId" class="text-xs text-ink-muted">
        {{ hint }}
      </p>
      <p v-if="error" :id="errorId" class="text-xs text-red-700" role="alert">
        {{ error }}
      </p>
    </div>
  </div>
</template>
