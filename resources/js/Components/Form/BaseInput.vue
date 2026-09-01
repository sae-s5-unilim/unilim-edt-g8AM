<script setup lang="ts">
import { computed, useAttrs } from "vue";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
    modelValue?: string | number | null;
    type?: string;
    block?: boolean;
    inputClass?: string;
}>();

const emit = defineEmits<{
    (e: "update:modelValue", value: string | number | null): void;
    (e: "input", event: Event): void;
    (e: "change", event: Event): void;
    (e: "blur", event: FocusEvent): void;
    (e: "focus", event: FocusEvent): void;
}>();

const attrs = useAttrs();
const forwardedAttrs = computed(() => {
    const { id: _id, class: _class, ...rest } = attrs as Record<string, unknown>;
    return rest;
});
const forwardedId = computed(() => attrs.id as string | undefined);
const forwardedClass = computed(() => attrs.class as string | undefined);

const inputType = computed(() => props.type ?? "text");

const baseClasses =
    "rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-60 disabled:cursor-not-allowed";

const classes = computed(() =>
    [
        baseClasses,
        props.block !== false ? "w-full" : undefined,
        props.inputClass,
        forwardedClass.value,
    ]
        .filter(Boolean)
        .join(" ")
);

const updateValue = (event: Event) => {
    const target = event.target as HTMLInputElement | null;

    if (!target) {
        return;
    }

    let newValue: string | number | null = target.value;

    if (inputType.value === "number") {
        newValue = target.value === "" ? null : Number(target.value);
        if (Number.isNaN(newValue)) {
            newValue = null;
        }
    }

    emit("update:modelValue", newValue);
    emit("input", event);
};

const handleChange = (event: Event) => emit("change", event);
const handleBlur = (event: FocusEvent) => emit("blur", event);
const handleFocus = (event: FocusEvent) => emit("focus", event);
</script>

<template>
    <input
        v-bind="forwardedAttrs"
        :id="forwardedId"
        :type="inputType"
        :value="modelValue ?? ''"
        :class="classes"
        @input="updateValue"
        @change="handleChange"
        @blur="handleBlur"
        @focus="handleFocus"
    />
</template>
