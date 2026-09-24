<script setup lang="ts">
const props = defineProps<{ type?: 'button' | 'submit' | 'reset' }>();
const emit = defineEmits<{ (e: 'click', event: MouseEvent): void }>();

const handleClick = (event: MouseEvent) => {
  emit('click', event);
};
</script>

<template>
  <button
    class="px-4 py-2 rounded-lg"
    :type="props.type ?? 'button'"
    @click="handleClick"
  >
    <slot />
  </button>
</template>
