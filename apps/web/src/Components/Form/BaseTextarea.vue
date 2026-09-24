<script setup lang="ts">
import { computed, useAttrs } from "vue";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
    modelValue?: string | null;
    textareaClass?: string;
    autoResize?: boolean;
}>();

const emit = defineEmits<{
    (e: "update:modelValue", value: string | null): void;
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

const classes = computed(() =>
    [
        "rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-60 disabled:cursor-not-allowed",
        "w-full",
        props.textareaClass,
        forwardedClass.value,
    ]
        .filter(Boolean)
        .join(" ")
);

const updateValue = (event: Event) => {
    const target = event.target as HTMLTextAreaElement | null;

    if (!target) {
        return;
    }

    if (props.autoResize) {
        target.style.height = "auto";
        target.style.height = `${target.scrollHeight}px`;
    }

    emit("update:modelValue", target.value);
    emit("input", event);
};

const handleChange = (event: Event) => emit("change", event);
const handleBlur = (event: FocusEvent) => emit("blur", event);
const handleFocus = (event: FocusEvent) => emit("focus", event);
</script>

<template>
    <textarea
        v-bind="forwardedAttrs"
        :id="forwardedId"
        :class="classes"
        :value="modelValue ?? ''"
        @input="updateValue"
        @change="handleChange"
        @blur="handleBlur"
        @focus="handleFocus"
    ></textarea>
</template>
