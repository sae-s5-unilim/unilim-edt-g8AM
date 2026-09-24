<script setup lang="ts">
import { computed } from "vue";

export type MultiSelectItem = {
    id: number;
    label: string;
};

const props = defineProps<{
    modelValue: number[];
    items: MultiSelectItem[];
    columns?: 1 | 2 | 3 | 4;
    disabled?: boolean;
}>();

const emit = defineEmits<{
    (e: "update:modelValue", value: number[]): void;
    (e: "change", value: number[]): void;
}>();

const gridColumnsClass = computed(() => {
    switch (props.columns) {
        case 1:
            return "grid-cols-1";
        case 2:
            return "grid-cols-1 sm:grid-cols-2";
        case 4:
            return "grid-cols-2 sm:grid-cols-4";
        case 3:
        default:
            return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
    }
});

const isSelected = (itemId: number) => {
    const currentValue = props.modelValue ?? [];
    return currentValue.includes(itemId);
};

const toggleSelection = (itemId: number, isChecked: boolean) => {
    const currentValue = props.modelValue ?? [];
    const nextSelection = new Set(currentValue);
    if (isChecked) {
        nextSelection.add(itemId);
    } else {
        nextSelection.delete(itemId);
    }

    const values = Array.from(nextSelection.values());
    emit("update:modelValue", values);
    emit("change", values);
};

const handleChange = (itemId: number, event: Event) => {
    const target = event.target as HTMLInputElement | null;
    if (!target) {
        return;
    }
    toggleSelection(itemId, target.checked);
};
</script>

<template>
    <div :class="['grid gap-2', gridColumnsClass]">
        <label
            v-for="item in items"
            :key="item.id"
            class="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer"
        >
            <input
                type="checkbox"
                :checked="isSelected(item.id)"
                :disabled="disabled"
                class="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
                @change="(event) => handleChange(item.id, event)"
            />
            <span>{{ item.label }}</span>
        </label>
    </div>
</template>
