<script setup lang="ts">
import { computed, toRef } from 'vue';
import CalendarSlot from '@/features/calendar/CalendarSlot.vue';
import { CalendarGroup, CalendarWeek } from '@/types/models/calendars';
import { useCellActions } from '@/features/calendar/useCellActions';

/** Case de la vue « semaines en colonnes » : les créneaux s'empilent, mêmes gestes qu'en lignes. */
const props = defineProps<{
  groupData: CalendarGroup;
  weekData: CalendarWeek;
  readonly?: boolean;
}>();

const isReadOnly = computed(() => props.readonly ?? false);

const {
  groupType,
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
</script>

<template>
  <div
    :class="[
      'relative flex h-full min-h-9 flex-col gap-0.5 p-1',
      {
        'cursor-pointer hover:bg-slate-50': canAdd && dropState === null,
        'ring-2 ring-inset ring-brand-line bg-brand-tint': dropState === 'ok' && !isDragOver,
        'ring-2 ring-inset ring-brand-ink bg-brand-line/40': dropState === 'ok' && isDragOver,
        'opacity-50': dropState === 'no',
        'drop-target--dragging': draggedSlot,
      },
    ]"
    :data-cell-type="groupType"
    :tabindex="canAdd ? 0 : undefined"
    :role="canAdd ? 'group' : undefined"
    :aria-label="canAdd ? `${addLabel} · S ${weekData.week}` : undefined"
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
      :week-data="weekData"
      :readonly="isReadOnly"
      stacked
    />
    <span
      v-if="draggedSlot && isDragOver && dropAllowed"
      class="pointer-events-none absolute inset-0 z-20 m-auto flex h-5 w-max items-center rounded-full bg-brand-ink px-2 text-xs font-bold text-white"
    >
      ＋ Copie ici
    </span>
  </div>
</template>

<style scoped>
/* Pendant un glisser, les créneaux ne captent plus la souris : la case entière reçoit le dépôt. */
.drop-target--dragging :deep(.calendar-slot) {
  pointer-events: none;
}
</style>
