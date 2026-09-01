<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { SelectOption } from "@/types/models/utils";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
    modelValue?: string | number | Array<string | number> | null;
    options?: SelectOption[];
    multiple?: boolean;
    block?: boolean;
    selectClass?: string;
}>();

const emit = defineEmits<{
    (
        e: "update:modelValue",
        value: string | number | Array<string | number> | null
    ): void;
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
        "rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-60 disabled:cursor-not-allowed",
        props.block !== false ? "w-full" : undefined,
        props.selectClass,
        forwardedClass.value,
    ]
        .filter(Boolean)
        .join(" ")
);

const parseValue = (raw: string) => {
    const maybeOption = props.options?.find(
        (option) => String(option.value) === raw
    );
    return maybeOption?.value ?? raw;
};

const updateValue = (event: Event) => {
    const target = event.target as HTMLSelectElement | null;
    if (!target) {
        return;
    }

    let newValue: string | number | Array<string | number> | null = null;

    if (props.multiple) {
        const selectedOptions = Array.from(target.selectedOptions);
        newValue = selectedOptions.map((option) => parseValue(option.value));
    } else {
        newValue = parseValue(target.value);
    }

    emit("update:modelValue", newValue);
    emit("change", event);
};

const handleBlur = (event: FocusEvent) => emit("blur", event);
const handleFocus = (event: FocusEvent) => emit("focus", event);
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
            v-for="option in options"
            :key="`${String(option.value ?? option.label)}`"
            :value="option.value ?? option.label"
        >
            {{ option.label }}
        </option>
    </select>
</template>
