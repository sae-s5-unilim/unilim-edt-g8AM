<script setup lang="ts">
import CalendarSlot from '@/features/calendar/CalendarSlot.vue';
import { computed, ref, toRef } from 'vue';
import { CalendarGroup, CalendarWeek, SlotType } from '@/types/models/calendars';
import { leavesPerChild } from '@/features/calendar/weekRowHeight';
import {
  LABEL_WIDTH,
  LEVEL_GAP,
  addRoom,
  columnWidth,
  slotWidth,
} from '@/features/calendar/columnWidth';
import { useCellActions } from '@/features/calendar/useCellActions';

const props = defineProps<{
  groupData: CalendarGroup;
  weekData: CalendarWeek;
  biggestCM: number;
  biggestTD: number;
  biggestTP: number;
  readonly?: boolean;
}>();

const isReadOnly = computed(() => props.readonly ?? false);

const {
  groupType,
  groupLabel,
  draggedSlot,
  dropAllowed,
  dropState,
  isDragOver,
  canAdd,
  addLabel,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  handleClick,
  handleKeydown,
  handleContextMenu,
} = useCellActions(toRef(props, 'groupData'), toRef(props, 'weekData'), isReadOnly);

// Même calcul que l'en-tête (`CalendarHeader.vue`), bande d'ajout comprise, pour rester alignés.
const cellWidth = computed(() => {
  const editable = !isReadOnly.value;
  switch (groupType.value) {
    case SlotType.CM:
      return columnWidth(props.biggestCM, editable, SlotType.CM);
    case SlotType.TD:
      return columnWidth(props.biggestTD, editable, SlotType.TD);
    case SlotType.TP:
      return columnWidth(props.biggestTP, editable, SlotType.TP);
    default:
      return slotWidth(null);
  }
});

// La place libre à la suite des créneaux : le cadre « + » du survol la montre. Il en reste toujours
// au moins la bande d'ajout.
const unit = computed(() => slotWidth(groupType.value));
const freeWidth = ref(0);
const measureRoom = (event: Event) => {
  const width = (event.currentTarget as HTMLElement).clientWidth;
  freeWidth.value = width - props.groupData.contents.length * unit.value;
};
const showGhost = computed(() => canAdd.value && freeWidth.value >= addRoom(groupType.value) - 8);
const ghostWidth = computed(() => Math.min(unit.value - 8, freeWidth.value - 8));
</script>

<template>
  <div class="calendar-cell flex w-max h-full" :data-cell-type="groupType">
    <div v-if="groupLabel" class="calendar-cell__label" :style="{ width: `${LABEL_WIDTH}px` }">
      <span class="calendar-cell__label-text">{{ groupLabel }}</span>
    </div>
    <div class="calendar-cell__body flex" :style="{ gap: `${LEVEL_GAP}px` }">
      <div
        :class="[
          'relative flex items-center justify-start border-r-2 border-b-2 border-gray-200 drop-target',
          {
            'bg-white': dropState !== 'ok',
            'cursor-pointer': canAdd,
            'ring-2 ring-inset ring-brand-line bg-brand-tint': dropState === 'ok' && !isDragOver,
            'ring-2 ring-inset ring-brand-ink bg-brand-line/40': dropState === 'ok' && isDragOver,
            'opacity-50': dropState === 'no',
            'drop-target--dragging': draggedSlot,
          },
        ]"
        :style="{ width: `${cellWidth}px` }"
        :dropzone="isReadOnly ? undefined : 'link'"
        :tabindex="canAdd ? 0 : undefined"
        :role="canAdd ? 'group' : undefined"
        :aria-label="canAdd ? addLabel : undefined"
        @mouseenter="measureRoom"
        @focus="measureRoom"
        @click="handleClick"
        @keydown="handleKeydown"
        @contextmenu="handleContextMenu"
        @dragover="handleDragOver"
        @dragleave="handleDragLeave"
        @drop="handleDrop"
      >
        <CalendarSlot
          v-for="(content, index) in groupData.contents"
          :key="content.id ?? index"
          :content="content"
          :content-type="groupType"
          :group-data="groupData"
          :week-data="props.weekData"
          :readonly="isReadOnly"
        />
        <div
          v-if="showGhost"
          class="cell-ghost"
          :style="{
            left: `${groupData.contents.length * unit}px`,
            width: `${ghostWidth}px`,
          }"
          aria-hidden="true"
        >
          +
        </div>
        <span
          v-if="draggedSlot && isDragOver && dropAllowed"
          class="pointer-events-none absolute inset-0 z-20 m-auto flex h-5 w-max items-center rounded-full bg-brand-ink px-2 text-xs font-bold text-white"
        >
          ＋ Copie ici
        </span>
      </div>
      <div class="flex flex-col">
        <CalendarCell
          v-for="group in groupData.groups"
          :key="group.id"
          :style="{ flex: `${leavesPerChild(groupData)} 1 0px` }"
          :group-data="group"
          :biggest-c-m="props.biggestCM"
          :biggest-t-d="props.biggestTD"
          :biggest-t-p="props.biggestTP"
          :week-data="props.weekData"
          :readonly="isReadOnly"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Pendant un glisser, les créneaux ne captent plus la souris : la case entière reçoit le dépôt. */
.drop-target--dragging :deep(.calendar-slot) {
  pointer-events: none;
}

.cell-ghost {
  position: absolute;
  top: 2px;
  bottom: 2px;
  display: none;
  margin-left: 4px;
  align-items: center;
  justify-content: center;
  border: 2px dashed #cbd5e1;
  border-radius: 6px;
  color: #475569;
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
}

.drop-target:hover > .cell-ghost,
.drop-target:focus-visible > .cell-ghost {
  display: flex;
}

.drop-target--dragging > .cell-ghost {
  display: none;
}

.calendar-cell__label {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-right: 1px solid #e2e8f0;
}

.calendar-cell__label-text {
  font-size: 0.75rem;
  font-weight: 600;
  color: #1f2937;
  text-align: right;
  word-break: break-word;
}
</style>
