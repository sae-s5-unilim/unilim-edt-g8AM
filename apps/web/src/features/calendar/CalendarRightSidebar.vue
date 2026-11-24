<script setup lang="ts">
import type { Calendar } from '@/types/models/calendars';
import RightSidebarElement from '@/features/calendar/RightSidebarElement.vue';
import { countLeaves, weekRowHeight } from '@/features/calendar/weekRowHeight';

defineProps<{
  weeksData: Calendar | null;
}>();
</script>

<template>
  <div class="flex flex-col border-gray-200">
    <div
      v-for="week in weeksData"
      :key="week.id"
      class="flex flex-col shrink-0"
      :style="{ height: `${weekRowHeight(week)}px` }"
    >
      <RightSidebarElement
        v-for="group in week.groups"
        :key="group.id"
        :group-data="group"
        class="border-l-2"
        :style="{ flex: `${countLeaves(group)} 1 0px` }"
      />
    </div>
  </div>
</template>
