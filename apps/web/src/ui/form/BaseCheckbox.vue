<script setup lang="ts">
import { computed, useAttrs } from 'vue';

defineOptions({ inheritAttrs: false });

// Sans valeur par défaut explicite, Vue remplace une prop booléenne absente par `false` :
// `trueValue` vaudrait alors `false` et la case s'afficherait inversée.
const props = withDefaults(
  defineProps<{
    modelValue?: boolean | string | number;
    trueValue?: boolean | string | number;
    falseValue?: boolean | string | number;
    label?: string;
  }>(),
  { modelValue: undefined, trueValue: undefined, falseValue: undefined, label: undefined },
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean | string | number): void;
  (e: 'change', event: Event): void;
  (e: 'blur', event: FocusEvent): void;
  (e: 'focus', event: FocusEvent): void;
}>();

const attrs = useAttrs();
const forwardedAttrs = computed(() => {
  const { id: _id, class: _class, ...rest } = attrs as Record<string, unknown>;
  return rest;
});
const forwardedId = computed(() => attrs.id as string | undefined);
const forwardedClass = computed(() => attrs.class as string | undefined);

const checked = computed(() => {
  if (props.trueValue !== undefined || props.falseValue !== undefined) {
    return props.modelValue === props.trueValue;
  }
  return Boolean(props.modelValue);
});

const resolveValue = (isChecked: boolean) => {
  if (props.trueValue !== undefined || props.falseValue !== undefined) {
    return isChecked ? (props.trueValue ?? true) : (props.falseValue ?? false);
  }
  return isChecked;
};

const updateValue = (event: Event) => {
  const target = event.target as HTMLInputElement | null;
  if (!target) {
    return;
  }
  const newValue = resolveValue(target.checked);
  emit('update:modelValue', newValue);
  emit('change', event);
};

const handleBlur = (event: FocusEvent) => emit('blur', event);
const handleFocus = (event: FocusEvent) => emit('focus', event);
</script>

<template>
  <label class="inline-flex items-center gap-2 text-sm text-gray-700">
    <input
      v-bind="forwardedAttrs"
      :id="forwardedId"
      type="checkbox"
      :checked="checked"
      :class="[
        'h-5 w-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed',
        forwardedClass,
      ]"
      @change="updateValue"
      @blur="handleBlur"
      @focus="handleFocus"
    />
    <slot>
      <span v-if="label">{{ label }}</span>
    </slot>
  </label>
</template>
