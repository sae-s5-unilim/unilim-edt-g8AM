<script setup lang="ts">
import { useAttrs } from "vue";
import FormField from "@/Components/Form/FormField.vue";
import {
    FormFieldValue,
    FormInputType,
    SelectOption,
} from "@/types/models/utils";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
    modelValue?: FormFieldValue;
    type?: FormInputType;
    label?: string;
    error?: string;
    options?: SelectOption[];
    checkboxLabel?: string;
}>();

const emit = defineEmits<{
    (e: "update:modelValue", value: FormFieldValue): void;
    (e: "input", event: Event): void;
    (e: "change", event: Event): void;
    (e: "blur", event: FocusEvent): void;
    (e: "focus", event: FocusEvent): void;
}>();

const attrs = useAttrs();
</script>

<template>
    <FormField
        v-bind="attrs"
        :model-value="props.modelValue"
        :type="props.type"
        :label="props.label"
        :error="props.error"
        :options="props.options"
        :checkbox-label="props.checkboxLabel"
        @update:model-value="emit('update:modelValue', $event)"
        @input="emit('input', $event)"
        @change="emit('change', $event)"
        @blur="emit('blur', $event)"
        @focus="emit('focus', $event)"
    >
        <slot />
    </FormField>
</template>
