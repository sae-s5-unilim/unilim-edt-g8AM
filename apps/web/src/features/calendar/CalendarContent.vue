<script setup lang="ts">
import CalendarCell from '@/features/calendar/CalendarCell.vue';
import CalendarHeader from '@/features/calendar/CalendarHeader.vue';
import { CalendarWeek } from '@/types/models/calendars';
import { ref, onMounted } from 'vue';
import { countLeaves, weekRowHeight } from '@/features/calendar/weekRowHeight';

defineProps<{
  weeksData: CalendarWeek[];
  biggestCM: number;
  biggestTD: number;
  biggestTP: number;
  readonly?: boolean;
}>();

const headerRef = ref<HTMLElement | null>(null);
const contentRef = ref<HTMLElement | null>(null);

onMounted(() => {
  if (headerRef.value && contentRef.value) {
    contentRef.value.addEventListener('scroll', () => {
      if (headerRef.value) {
        headerRef.value.scrollLeft = contentRef.value!.scrollLeft;
      }
    });

    headerRef.value.addEventListener('scroll', () => {
      if (contentRef.value) {
        contentRef.value.scrollLeft = headerRef.value!.scrollLeft;
      }
    });
  }
});
</script>

<template>
  <div class="calendar-content">
    <!-- Header avec son propre scroll -->
    <div ref="headerRef" class="overflow-x-scroll hide-scrollbar">
      <CalendarHeader
        :biggest-c-m="biggestCM"
        :biggest-t-d="biggestTD"
        :biggest-t-p="biggestTP"
        :editable="!readonly"
      />
    </div>
    <!-- Contenu scrollable -->
    <div ref="contentRef" class="overflow-x-scroll scrollbar-visible">
      <div
        v-for="week in weeksData"
        :key="week.id"
        class="flex flex-col shrink-0"
        :style="{ height: `${weekRowHeight(week)}px` }"
      >
        <div class="flex flex-col h-full">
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

.hide-scrollbar {
  -ms-overflow-style: none; /* Pour Internet Explorer et Edge */
  scrollbar-width: none; /* Pour Firefox */
}

.hide-scrollbar::-webkit-scrollbar {
  display: none; /* Pour Chrome, Safari et Opera */
}
</style>
