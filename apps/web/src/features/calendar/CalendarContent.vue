<script setup lang="ts">
import CalendarCell from '@/features/calendar/CalendarCell.vue';
import CalendarHeader from '@/features/calendar/CalendarHeader.vue';
import CalendarLeftSidebar from '@/features/calendar/CalendarLeftSidebar.vue';
import CalendarRightSidebar from '@/features/calendar/CalendarRightSidebar.vue';
import RightSidebarHeader from '@/features/calendar/RightSidebarHeader.vue';
import { CalendarWeek } from '@/types/models/calendars';
import { countLeaves, weekRowHeight } from '@/features/calendar/weekRowHeight';

defineProps<{
  weeksData: CalendarWeek[];
  biggestCM: number;
  biggestTD: number;
  biggestTP: number;
  readonly?: boolean;
}>();
</script>

<template>
  <!-- Semaines en lignes. Le tableau défile dans le cadre de `CalendarTable` : l'en-tête reste en
       haut, les semaines à gauche et les heures à droite. -->
  <div class="w-max min-w-full">
    <div class="sticky top-0 z-20 flex bg-slate-100">
      <div class="sticky left-0 z-10 w-12 shrink-0 bg-slate-100" aria-hidden="true" />
      <CalendarHeader
        :biggest-c-m="biggestCM"
        :biggest-t-d="biggestTD"
        :biggest-t-p="biggestTP"
        :editable="!readonly"
      />
      <RightSidebarHeader class="sticky right-0 z-10 ml-auto shrink-0 bg-slate-100" />
    </div>
    <div class="flex">
      <CalendarLeftSidebar
        :weeks-data="weeksData"
        class="sticky left-0 z-10 shrink-0 bg-slate-100"
      />
      <div class="flex flex-col">
        <div
          v-for="week in weeksData"
          :key="week.id"
          class="flex flex-col shrink-0"
          :style="{ height: `${weekRowHeight(week)}px` }"
        >
          <CalendarCell
            v-for="group in week.groups"
            :key="group.id"
            :style="{ flex: `${countLeaves(group)} 1 0px` }"
            :group-data="group"
            :biggest-c-m="biggestCM"
            :biggest-t-d="biggestTD"
            :biggest-t-p="biggestTP"
            :week-data="week"
            :readonly="readonly"
          />
        </div>
      </div>
      <CalendarRightSidebar
        :weeks-data="weeksData"
        class="sticky right-0 z-10 ml-auto shrink-0 bg-white"
      />
    </div>
  </div>
</template>
