<script setup lang="ts">
import { useSubgroupWords } from '@/features/groups/subgroupLabel';

const subgroupWords = useSubgroupWords();
</script>

<template>
  <div class="flex border-l-2">
    <div
      class="w-12 flex flex-col items-center justify-center border-r-2 border-b-2 border-gray-200 font-semibold bg-yellow-100 h-12 rounded-tl-xl leading-tight"
      title="Heures prévues pour cette ressource, par promotion"
    >
      CM
      <span class="text-[10px] font-normal text-gray-600">heures</span>
    </div>
    <div
      class="w-12 flex flex-col items-center justify-center border-r-2 border-b-2 border-gray-200 font-semibold bg-red-100 h-12 leading-tight"
      title="Heures prévues pour cette ressource, par groupe"
    >
      TD
      <span class="text-[10px] font-normal text-gray-600">heures</span>
    </div>
    <div
      class="w-12 flex flex-col items-center justify-center border-r-2 border-b-2 border-gray-200 font-semibold bg-blue-100 h-12 rounded-tr-xl leading-tight"
      :title="`Heures prévues pour cette ressource, par ${subgroupWords.lower}`"
    >
      TP
      <span class="text-[10px] font-normal text-gray-600">heures</span>
    </div>
  </div>
</template>
