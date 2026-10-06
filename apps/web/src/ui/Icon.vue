<script setup lang="ts">
import { computed } from 'vue';
import * as icons from 'lucide-vue-next';
import type { LucideIcon } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    name: keyof typeof icons;
    size?: number;
    color?: string;
    strokeWidth?: number;
  }>(),
  {
    size: 24,
    color: 'black',
    strokeWidth: 2,
  },
);

const icon = computed<LucideIcon | null>(() => {
  return (icons[props.name] as LucideIcon) ?? null;
});
</script>

<template>
  <component
    :is="icon"
    v-if="icon"
    :size="props.size"
    :color="props.color"
    :stroke-width="props.strokeWidth"
  />
</template>
