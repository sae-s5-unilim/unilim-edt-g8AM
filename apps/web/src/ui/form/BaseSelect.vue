<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { SelectOption } from '@/types/models/utils';

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  modelValue?: string | number | Array<string | number> | null;
  options?: SelectOption[];
  multiple?: boolean;
  block?: boolean;
  selectClass?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number | Array<string | number> | null): void;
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

const classes = computed(() =>
  [
    'rounded-ctl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed',
    props.block !== false ? 'w-full' : undefined,
    props.selectClass,
    forwardedClass.value,
  ]
    .filter(Boolean)
    .join(' '),
);

/** Options sans groupe, puis un `<optgroup>` par titre de groupe, dans l'ordre d'apparition. */
const ungroupedOptions = computed(() => (props.options ?? []).filter((option) => !option.group));
const optionGroups = computed(() => {
  const groups = new Map<string, SelectOption[]>();
  for (const option of props.options ?? []) {
    if (option.group) groups.set(option.group, [...(groups.get(option.group) ?? []), option]);
  }
  return [...groups].map(([label, options]) => ({ label, options }));
});

const parseValue = (raw: string) => {
  const maybeOption = props.options?.find((option) => String(option.value) === raw);
  return maybeOption?.value ?? raw;
};

const updateValue = (event: Event) => {
  const target = event.target as HTMLSelectElement | null;
  if (!target) {
    return;
  }

  let newValue: string | number | Array<string | number> | null;

  if (props.multiple) {
    const selectedOptions = Array.from(target.selectedOptions);
    newValue = selectedOptions.map((option) => parseValue(option.value));
  } else {
    newValue = parseValue(target.value);
  }

  emit('update:modelValue', newValue);
  emit('change', event);
};

const handleBlur = (event: FocusEvent) => emit('blur', event);
const handleFocus = (event: FocusEvent) => emit('focus', event);
</script>

<template>
  <select
    v-bind="forwardedAttrs"
    :id="forwardedId"
    :multiple="multiple"
    :value="modelValue ?? (multiple ? [] : '')"
    :class="classes"
    @change="updateValue"
    @blur="handleBlur"
    @focus="handleFocus"
  >
    <option
      v-for="option in ungroupedOptions"
      :key="`${String(option.value ?? option.label)}`"
      :value="option.value ?? option.label"
    >
      {{ option.label }}
    </option>
    <optgroup v-for="group in optionGroups" :key="group.label" :label="group.label">
      <option
        v-for="option in group.options"
        :key="`${String(option.value ?? option.label)}`"
        :value="option.value ?? option.label"
      >
        {{ option.label }}
      </option>
    </optgroup>
  </select>
</template>
