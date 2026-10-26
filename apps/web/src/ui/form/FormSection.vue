<script setup lang="ts">
const props = defineProps<{
  title?: string;
  description?: string;
  bordered?: boolean;
}>();
</script>

<template>
  <section
    :class="[
      'flex flex-col gap-3',
      props.bordered ? 'border border-slate-200 rounded-card p-4' : '',
    ]"
  >
    <header v-if="props.title || props.description" class="flex flex-col gap-1">
      <h3 v-if="props.title" class="text-base font-bold text-ink">
        {{ props.title }}
      </h3>
      <p v-if="props.description" class="text-sm text-ink-muted">
        {{ props.description }}
      </p>
    </header>
    <div class="flex flex-col gap-3">
      <slot />
    </div>
  </section>
</template>
