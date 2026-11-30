<script setup lang="ts">
import { computed } from 'vue';
import { headerWidth } from '@/features/calendar/columnWidth';
import { useHeaderColors } from '@/features/calendar/headerColors';
import { SlotType } from '@/types/models/calendars';

const props = defineProps<{
  biggestCM: number;
  biggestTD: number;
  biggestTP: number;
  /** Calendrier modifiable : les cases ont une bande d'ajout, l'en-tête s'élargit d'autant. */
  editable?: boolean;
}>();

const cmWidth = computed(
  () => `${headerWidth(props.biggestCM, props.editable ?? false, SlotType.CM)}px`,
);
const tdWidth = computed(
  () => `${headerWidth(props.biggestTD, props.editable ?? false, SlotType.TD)}px`,
);
const tpWidth = computed(
  () => `${headerWidth(props.biggestTP, props.editable ?? false, SlotType.TP)}px`,
);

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
          class="flex items-center justify-center font-semibold text-gray-700 border-r-2 border-b-2 border-gray-200 h-12 rounded-tl-xl"
          :style="{ width: cmWidth, backgroundColor: headerColors.CM }"
        >
          CM
        </div>
        <!-- TD Header -->
        <div
          class="flex items-center justify-center font-semibold text-gray-700 border-r-2 border-b-2 border-gray-200 h-12"
          :style="{ width: tdWidth, backgroundColor: headerColors.TD }"
        >
          TD
        </div>
        <!-- TP Header -->
        <div
          class="flex items-center justify-center font-semibold text-gray-700 border-r-2 border-b-2 border-gray-200 h-12 rounded-tr-xl"
          :style="{ width: tpWidth, backgroundColor: headerColors.TP }"
        >
          TP
        </div>
      </div>
    </div>
  </div>
</template>
