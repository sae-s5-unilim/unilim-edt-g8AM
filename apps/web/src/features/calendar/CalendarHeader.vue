<script setup lang="ts">
import { computed } from 'vue';
import { columnWidth } from '@/features/calendar/columnWidth';
import { useHeaderColors } from '@/features/calendar/headerColors';

const props = defineProps<{
  biggestCM: number;
  biggestTD: number;
  biggestTP: number;
  /** Calendrier modifiable : les cases ont une bande d'ajout, l'en-tête s'élargit d'autant. */
  editable?: boolean;
}>();

const cmWidth = computed(() => `${columnWidth(props.biggestCM, props.editable ?? false)}px`);
const tdWidth = computed(() => `${columnWidth(props.biggestTD, props.editable ?? false)}px`);
const tpWidth = computed(() => `${columnWidth(props.biggestTP, props.editable ?? false)}px`);

const headerColors = useHeaderColors();
</script>

<template>
  <div>
    <!-- Headers wrapper -->
    <div class="w-max">
      <!-- Headers container -->
      <div class="flex">
        <!-- CM Header -->
        <div
          class="flex items-center justify-center font-semibold text-gray-700 border-r-2 border-b-2 border-gray-200 h-12 min-w-96 rounded-tl-xl"
          :style="{ width: cmWidth, backgroundColor: headerColors.CM }"
        >
          CM
        </div>
        <!-- TD Header -->
        <div
          class="flex items-center justify-center font-semibold text-gray-700 border-r-2 border-b-2 border-gray-200 h-12 min-w-96"
          :style="{ width: tdWidth, backgroundColor: headerColors.TD }"
        >
          TD
        </div>
        <!-- TP Header -->
        <div
          class="flex items-center justify-center font-semibold text-gray-700 border-r-2 border-b-2 border-gray-200 h-12 min-w-96 rounded-tr-xl"
          :style="{ width: tpWidth, backgroundColor: headerColors.TP }"
        >
          TP
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scrollbar-visible {
  scrollbar-gutter: stable;
}

.scrollbar-visible::-webkit-scrollbar {
  height: 10px;
  display: block;
}

.scrollbar-visible::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.scrollbar-visible::-webkit-scrollbar-thumb {
  background: #9ca3af;
  border-radius: 5px;
}

.scrollbar-visible::-webkit-scrollbar-thumb:hover {
  background: #555;
}
</style>
