<script setup lang="ts">
import CalendarSlot from '@/features/calendar/CalendarSlot.vue';
import { computed, inject, ref } from 'vue';
import { CalendarGroup, CalendarWeek, SlotType } from '@/types/models/calendars';
import { useCalendarStore } from '@/stores/calendar';
import { countLeaves } from '@/features/calendar/weekRowHeight';
import { calendarActionsKey } from '@/features/calendar/calendarActions';
import { canCopyInto } from '@/features/calendar/slotPayload';
import { ADD_ROOM, SLOT_WIDTH, columnWidth } from '@/features/calendar/columnWidth';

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

// Même calcul que l'en-tête (`CalendarHeader.vue`), bande d'ajout comprise, pour rester alignés.
const cellWidth = computed(() => {
  const editable = !isReadOnly.value;
  switch (getGroupType()) {
    case SlotType.CM:
      return columnWidth(props.biggestCM, editable);
    case SlotType.TD:
      return columnWidth(props.biggestTD, editable);
    case SlotType.TP:
      return columnWidth(props.biggestTP, editable);
    default:
      return SLOT_WIDTH;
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

// La place libre à la suite des créneaux : le cadre « + » du survol la montre. Elle se mesure sur la
// case affichée, qui a une largeur minimale (`min-w-96`) plus grande que `cellWidth` quand la
// colonne compte peu de créneaux. Il en reste toujours au moins la bande d'ajout.
const freeWidth = ref(0);
const measureRoom = (event: Event) => {
  const width = (event.currentTarget as HTMLElement).clientWidth;
  freeWidth.value = width - props.groupData.contents.length * SLOT_WIDTH;
};
const showGhost = computed(() => canAdd.value && freeWidth.value >= ADD_ROOM - 8);
const ghostWidth = computed(() => Math.min(SLOT_WIDTH - 8, freeWidth.value - 8));

const isInsideSlot = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('.calendar-slot') !== null;

// La fenêtre d'ajout s'ouvre sur la case : type de cours, groupe et semaine sont déjà choisis.
const openAddWindow = () => {
  const type = getGroupType();
  if (!type) return;
  calendarStore.showAddCalendarPopup({
    type,
    groupData: props.groupData,
    weekData: props.weekData,
    teacherIds: [],
  });
};

const handleClick = (event: MouseEvent) => {
  if (!canAdd.value || isInsideSlot(event.target)) return;
  openAddWindow();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (!canAdd.value || event.target !== event.currentTarget) return;
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  openAddWindow();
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
        @mouseenter="measureRoom"
        @focus="measureRoom"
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
          :style="{
            left: `${groupData.contents.length * SLOT_WIDTH}px`,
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
