<script setup lang="ts">
import { computed } from 'vue';
import Icon from '@/ui/Icon.vue';
import { MenuItem } from '@/types/models/utils';
import { useLabelsStore } from '@/stores/labelsStore';

const labelsStore = useLabelsStore();

const props = defineProps<{
  item: MenuItem;
  active: boolean;
}>();

const emit = defineEmits<{ select: [] }>();

const displayLabel = computed(() => {
  return labelsStore.getLabel(props.item.label) || props.item.label;
});
</script>

<template>
  <li :class="['menu-item w-full px-1', { disabled: item.disable }]">
    <button
      type="button"
      class="flex w-full flex-col items-center rounded-2xl"
      :disabled="item.disable"
      :aria-current="active ? 'page' : undefined"
      @click="emit('select')"
    >
      <div
        :class="[
          'icon-wrapper flex justify-center items-center w-12 h-10 rounded-2xl transition-colors',
          active ? 'bg-pink-100 text-pink-700' : 'bg-transparent text-slate-700 hover:bg-slate-100',
        ]"
      >
        <Icon :name="item.iconClass" :size="22" :stroke-width="2" />
      </div>
      <span
        class="text-center text-xs font-medium text-slate-700 leading-tight mt-1 max-w-full break-words select-none"
      >
        {{ displayLabel }}
      </span>
    </button>
  </li>
</template>

<style scoped>
.disabled {
  opacity: 0.3 !important;
  cursor: default !important;
  pointer-events: none !important;
}

.icon-wrapper {
  filter: brightness(100%);
  transition: filter 0.3s ease-in-out;
}

.disabled {
  opacity: 0.5;
}

.menu-item:hover:not(.disabled) {
  cursor: pointer;
}

.menu-item:hover:not(.disabled) .icon-wrapper {
  filter: brightness(90%);
}
</style>
