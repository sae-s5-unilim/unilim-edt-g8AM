<script setup lang="ts">
import { computed } from 'vue';
import type { AudienceOption } from '@/features/calendar/audience';

const props = defineProps<{
  options: AudienceOption[];
  disabled?: boolean;
}>();

/** Valeur choisie : `promotion`, `group:<id>` ou `subgroup:<id>` (voir `audience.ts`). */
const model = defineModel<string>({ required: true });

const promotionOptions = computed(() => props.options.filter((option) => option.group === null));

/** Les groupes, dans l'ordre, chacun avec son option « tout le groupe » et ses sous-groupes. */
const groups = computed(() => {
  const byGroup = new Map<string, AudienceOption[]>();
  for (const option of props.options) {
    if (option.group === null) continue;
    byGroup.set(option.group, [...(byGroup.get(option.group) ?? []), option]);
  }
  return [...byGroup.entries()].map(([name, options]) => ({ name, options }));
});
</script>

<template>
  <select
    v-model="model"
    aria-label="Public"
    :disabled="disabled || options.length === 0"
    class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:opacity-60"
  >
    <option v-for="option in promotionOptions" :key="option.value" :value="option.value">
      {{ option.label }}
    </option>
    <optgroup v-for="group in groups" :key="group.name" :label="group.name">
      <option v-for="option in group.options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </optgroup>
  </select>
</template>
