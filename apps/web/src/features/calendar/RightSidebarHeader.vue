<script setup lang="ts">
import { useSubgroupWords } from '@/features/groups/subgroupLabel';
import { useHeaderColors } from '@/features/calendar/headerColors';

const subgroupWords = useSubgroupWords();
const headerColors = useHeaderColors();
</script>

<template>
  <div class="flex border-l-2">
    <div
      class="w-12 flex flex-col items-center justify-center border-r-2 border-b-2 border-gray-200 font-semibold h-12 rounded-tl-xl leading-tight"
      :style="{ backgroundColor: headerColors.CM }"
      title="Heures prévues pour cette ressource, par promotion"
    >
      CM
      <span class="text-xs font-normal text-gray-600">heures</span>
    </div>
    <div
      class="w-12 flex flex-col items-center justify-center border-r-2 border-b-2 border-gray-200 font-semibold h-12 leading-tight"
      :style="{ backgroundColor: headerColors.TD }"
      title="Heures prévues pour cette ressource, par groupe"
    >
      TD
      <span class="text-xs font-normal text-gray-600">heures</span>
    </div>
    <div
      class="w-12 flex flex-col items-center justify-center border-r-2 border-b-2 border-gray-200 font-semibold h-12 rounded-tr-xl leading-tight"
      :style="{ backgroundColor: headerColors.TP }"
      :title="`Heures prévues pour cette ressource, par ${subgroupWords.lower}`"
    >
      TP
      <span class="text-xs font-normal text-gray-600">heures</span>
    </div>
  </div>
</template>
