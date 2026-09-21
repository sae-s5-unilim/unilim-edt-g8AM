<script setup lang="ts">
import { computed } from "vue";

type OptionRecord = Record<string, string | number | boolean | null | undefined>;

const props = withDefaults(
    defineProps<{
        label?: string;
        modelValue?: string | number;
        error?: string;
        id?: string;
        showLabel?: boolean;
        showError?: boolean;
        options: OptionRecord[];
        optionLabel?: string;
        optionValue?: string;
    }>(),
    {
        label: "",
        modelValue: "",
        error: "",
        showLabel: false,
        showError: false,
        optionLabel: "label",
        optionValue: "value",
    }
);

const emit = defineEmits<{
    (event: "update:modelValue", value: string | number): void;
}>();

interface NormalizedOption {
    key: string;
    value: string;
    label: string;
    rawValue: string | number | boolean | null | undefined;
}

const selectId = computed(
    () => props.id ?? `select-${Math.random().toString(36).slice(2, 11)}`
);

const normalizedOptions = computed<NormalizedOption[]>(() =>
    props.options.map((option) => {
        const rawValue = option[props.optionValue];
        const optionKey = String(rawValue ?? JSON.stringify(option));

        return {
            key: optionKey,
            value: String(rawValue ?? ""),
            label: String(option[props.optionLabel] ?? ""),
            rawValue,
        };
    })
);

const handleChange = (event: Event) => {
    const target = event.target;

    if (!(target instanceof HTMLSelectElement)) {
        return;
    }

    const selectedOption = normalizedOptions.value.find(
        (option) => option.value === target.value
    );

    if (selectedOption?.rawValue !== undefined && selectedOption.rawValue !== null) {
        if (typeof selectedOption.rawValue === "number") {
            emit("update:modelValue", selectedOption.rawValue);
            return;
        }

        if (typeof selectedOption.rawValue === "string") {
            emit("update:modelValue", selectedOption.rawValue);
            return;
        }
    }

    emit("update:modelValue", target.value);
};
</script>

<template>
  <div class="select-wrapper max-w-xs">
    <label 
      v-if="label" 
      :for="selectId" 
      class="block text-sm font-medium text-black font-bold mb-1"
    >
      {{ label }}
    </label>
    
    <select
    :id="selectId"
    :value="String(modelValue ?? '')"
    @change="handleChange"
    :class="[
      'px-3 py-2 border border-black rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8',
      String(modelValue ?? '') === '' ? 'text-gray-500' : 'text-black'
    ]"
    v-bind="$attrs"
  >
    <option value="">Sélectionnez une option</option>
    <option 
      v-for="option in normalizedOptions" 
      :key="option.key" 
      :value="option.value"
    >
      {{ option.label }}
    </option>
  </select>

    <p v-if="error" class="mt-1 text-sm text-red-600 font-bold">
      {{ error }}
    </p>
  </div>
</template> 
