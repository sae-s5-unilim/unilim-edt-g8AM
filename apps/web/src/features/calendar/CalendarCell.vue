<script setup lang="ts">
import CalendarSlot from '@/features/calendar/CalendarSlot.vue';
import { computed, inject, ref } from 'vue';
import { CalendarGroup, CalendarWeek, SlotType } from '@/types/models/calendars';
import { useCalendarStore } from '@/stores/calendar';
import { countLeaves } from '@/features/calendar/weekRowHeight';
import { calendarActionsKey } from '@/features/calendar/calendarActions';
import { canCopyInto } from '@/features/calendar/slotPayload';

const calendarStore = useCalendarStore();
const calendarActions = inject(calendarActionsKey, null);

const props = defineProps<{
  groupData: CalendarGroup;
  weekData: CalendarWeek;
  biggestCM: number;
  biggestTD: number;
  biggestTP: number;
  readonly?: boolean;
}>();

const isDragOver = ref<boolean>(false);

const isReadOnly = computed(() => props.readonly ?? false);

const getGroupType = (): SlotType | null => {
  if (props.groupData.type) {
    return props.groupData.type;
  }

  if (props.groupData.contents && props.groupData.contents.length > 0) {
    return props.groupData.contents[0].type;
  }

  return null;
};

// Un cours glissé ne se dépose que dans une case du même type.
const draggedSlot = computed(() => calendarStore.draggedSlot);
const dropAllowed = computed(() =>
  draggedSlot.value ? canCopyInto(draggedSlot.value.type, getGroupType()) : false,
);
const dropState = computed<'ok' | 'no' | null>(() => {
  if (!draggedSlot.value || isReadOnly.value) return null;
  return dropAllowed.value ? 'ok' : 'no';
});

const handleDragOver = (event: DragEvent) => {
  if (isReadOnly.value || !draggedSlot.value) {
    return;
  }
  if (!dropAllowed.value) {
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    return;
  }
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  isDragOver.value = true;
};

const handleDragLeave = () => {
  if (isReadOnly.value) {
    return;
  }
  isDragOver.value = false;
};

const handleDrop = (e: DragEvent) => {
  if (isReadOnly.value) {
    return;
  }

  const dragged = draggedSlot.value;
  if (!dragged) {
    return;
  }

  e.preventDefault();
  isDragOver.value = false;
  calendarStore.endSlotDrag();
  const type = getGroupType();
  if (type && canCopyInto(dragged.type, type)) {
    void calendarActions?.copySlot(dragged.content, {
      type,
      groupData: props.groupData,
      weekData: props.weekData,
    });
  }
};

const cellWidth = computed(() => {
  const type = getGroupType();
  switch (type) {
    case SlotType.CM:
      return props.biggestCM * 96;
    case SlotType.TD:
      return props.biggestTD * 96;
    case SlotType.TP:
      return props.biggestTP * 96;
    default:
      return 96;
  }
});

const groupLabel = computed(() => {
  const explicitLabel = props.groupData.name ?? props.groupData.label ?? props.groupData.code;
  return explicitLabel ?? null;
});

// Ajout d'un créneau : un clic dans la zone vide de la case, la touche Entrée ou un clic droit.
const canAdd = computed(() => !isReadOnly.value && getGroupType() !== null);

const addLabel = computed(
  () =>
    `Ajouter un créneau ${getGroupType() ?? ''}${groupLabel.value ? ` · ${groupLabel.value}` : ''}`,
);

// Une place libre à la suite des créneaux : le cadre « + » du survol la montre.
const showGhost = computed(
  () => canAdd.value && props.groupData.contents.length * 96 < cellWidth.value,
);

const isInsideSlot = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('.calendar-slot') !== null;

const openQuickAdd = (x: number, y: number) => {
  const type = getGroupType();
  if (!type) return;
  calendarStore.showQuickAdd({ x, y, type, groupData: props.groupData, weekData: props.weekData });
};

const handleClick = (event: MouseEvent) => {
  if (!canAdd.value || isInsideSlot(event.target)) return;
  openQuickAdd(event.clientX + 6, event.clientY + 6);
};

const handleKeydown = (event: KeyboardEvent) => {
  if (!canAdd.value || event.target !== event.currentTarget) return;
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  openQuickAdd(rect.left + 16, rect.bottom);
};

const handleContextMenu = (event: MouseEvent) => {
  // Le menu d'un créneau est ouvert par le créneau lui-même.
  if (!canAdd.value || isInsideSlot(event.target)) return;
  const type = getGroupType();
  if (!type) return;
  event.preventDefault();
  calendarStore.showContextMenu({
    x: event.clientX,
    y: event.clientY,
    type,
    groupData: props.groupData,
    weekData: props.weekData,
  });
};
</script>

<template>
  <div class="calendar-cell flex w-max h-full" :data-cell-type="getGroupType()">
    <div v-if="groupLabel" class="calendar-cell__label">
      <span class="calendar-cell__label-text">{{ groupLabel }}</span>
    </div>
    <div class="calendar-cell__body flex">
      <div
        :class="[
          'relative min-w-96 flex items-center justify-start border-r-2 border-b-2 border-gray-200 drop-target',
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
        @click="handleClick"
        @keydown="handleKeydown"
        @contextmenu="handleContextMenu"
        @dragover="handleDragOver"
        @dragleave="handleDragLeave"
        @drop="
          (e) => {
            handleDrop(e);
            isDragOver = false;
          }
        "
      >
        <CalendarSlot
          v-for="(content, index) in groupData.contents"
          :key="content.id ?? index"
          :content="content"
          :content-type="getGroupType()"
          :group-data="groupData"
          :week-data="props.weekData"
          :readonly="isReadOnly"
        />
        <div
          v-if="showGhost"
          class="cell-ghost"
          :style="{ left: `${groupData.contents.length * 96}px` }"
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
          :style="{ flex: `${countLeaves(group)} 1 0px` }"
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
  width: 88px;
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
  width: 30%;
  min-width: 40px;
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

.calendar-cell__body {
  gap: 0.5rem;
}
</style>
