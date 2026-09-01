<script setup lang="ts">
import IconButton from "@/Components/IconButton.vue";

const props = defineProps<{
    title: string;
    show?: boolean;
}>();

const emit = defineEmits(["close"]);
</script>

<template>
    <div
        class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999]"
        v-if="props.show === undefined || props.show === true"
    >
        <div
            class="rounded-2xl p-6 bg-white flex flex-col gap-4 w-[92vw] max-w-4xl max-h-[85vh] overflow-hidden"
        >
            <div class="flex justify-between gap-10 items-center">
                <h1 class="text-2xl font-bold">{{ title }}</h1>
                <IconButton
                    iconClass="X"
                    bgColor="#FF3B30"
                    iconColor="white"
                    small
                    @click="emit('close')"
                />
            </div>
            <div class="flex-1 overflow-y-auto pr-1 sm:pr-2">
                <slot />
            </div>
        </div>
    </div>
</template>
