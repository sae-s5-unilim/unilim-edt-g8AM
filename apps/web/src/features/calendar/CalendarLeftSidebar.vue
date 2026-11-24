<script setup lang="ts">
import type { Calendar } from '@/types/models/calendars';
import { weekRowHeight } from '@/features/calendar/weekRowHeight';

defineProps<{
  weeksData: Calendar | null;
}>();
</script>

<template>
  <div class="flex flex-col">
    <div
      v-for="week in weeksData"
      :key="week.id"
      class="border-2 border-r-gray-200 border-b-gray-200 rounded-l-xl flex shrink-0 items-center justify-center w-12 bg-[#FFE5DA]"
      :style="{ height: `${weekRowHeight(week)}px` }"
    >
      S {{ week.week }}
    </div>
  </div>
</template>
