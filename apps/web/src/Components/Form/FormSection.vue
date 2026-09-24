<script setup lang="ts">
const props = defineProps<{
    title?: string;
    description?: string;
    bordered?: boolean;
}>();
</script>

<template>
    <section :class="['flex flex-col gap-3', props.bordered ? 'border border-gray-200 rounded-lg p-4' : '']">
        <header v-if="props.title || props.description" class="flex flex-col gap-1">
            <h3 v-if="props.title" class="text-base font-semibold text-gray-800">
                {{ props.title }}
            </h3>
            <p v-if="props.description" class="text-sm text-gray-500">
                {{ props.description }}
            </p>
        </header>
        <div class="flex flex-col gap-3">
            <slot />
        </div>
    </section>
</template>
