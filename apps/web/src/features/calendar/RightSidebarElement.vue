<script setup lang="ts">
import { computed } from 'vue';
import { formatHours, hoursTooltip, sumHours } from '@/features/calendar/hoursFormat';
import { leavesPerChild } from '@/features/calendar/weekRowHeight';
import type { CalendarGroup } from '@/types/models/calendars';

const props = defineProps<{
  groupData: CalendarGroup;
}>();

const groupHours = computed(() => sumHours(props.groupData?.contents));

const groupName = computed<string | null>(
  () => props.groupData?.name ?? props.groupData?.label ?? props.groupData?.code ?? null,
);
</script>

<template>
  <div class="flex w-max">
    <div
      class="w-12 flex items-center justify-start bg-white border-r-2 border-b-2 border-gray-200"
    >
      <p class="w-full text-center text-sm" :title="hoursTooltip(groupName, groupHours)">
        {{ formatHours(groupHours) }}
      </p>
    </div>
    <div class="flex flex-col">
      <RightSidebarElement
        v-for="group in groupData.groups"
        :key="group.id"
        :group-data="group"
        :style="{ flex: `${leavesPerChild(groupData)} 1 0px` }"
      />
    </div>
  </div>
</template>
