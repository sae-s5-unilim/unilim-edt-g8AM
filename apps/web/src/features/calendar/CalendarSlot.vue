<script setup lang="ts">
import { computed } from 'vue';
import { CalendarContent, CalendarGroup, CalendarWeek, SlotType } from '@/types/models/calendars';
import { useCalendarStore } from '@/stores/calendar';
import { Pencil } from 'lucide-vue-next';
import { slotWidth } from '@/features/calendar/columnWidth';
import { courseBackground, useCourseTypeColors } from '@/composables/useCourseTypeColors';
import { shadeColor } from '@/features/timetable/gridTime';

const calendarStore = useCalendarStore();

// Couleurs des types de cours, les mêmes que dans l'emploi du temps.
const { colors } = useCourseTypeColors();

const props = defineProps<{
  content: CalendarContent;
  contentType: SlotType | null;
  groupData: CalendarGroup;
  weekData: CalendarWeek;
  readonly?: boolean;
  /** Semaines en colonnes : le créneau prend la largeur de la case, les créneaux s'empilent. */
  stacked?: boolean;
}>();

const widthStyle = computed(() =>
  props.stacked ? undefined : { width: `${slotWidth(props.contentType)}px` },
);

const openEditPopup = () => {
  if (props.readonly) {
    return;
  }
  calendarStore.showEditCalendarPopup({
    slot: props.content,
    groupData: props.groupData,
    weekData: props.weekData,
  });
};

// Glisser le créneau sur une autre case du même type en crée une copie (la case la reçoit).
const handleDragStart = (event: DragEvent) => {
  if (props.readonly || !props.contentType) {
    event.preventDefault();
    return;
  }
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData('text/plain', teacherCodeDisplay.value);
  }
  // Changer l'affichage pendant `dragstart` fait annuler le glisser par Chrome : on attend la fin
  // de l'événement.
  const dragged = { type: props.contentType, content: props.content };
  setTimeout(() => calendarStore.startSlotDrag(dragged), 0);
};

const handleDragEnd = () => {
  calendarStore.endSlotDrag();
};

const handleContextMenu = (event: MouseEvent) => {
  if (props.readonly || !props.contentType) {
    return;
  }
  event.preventDefault();
  calendarStore.showContextMenu({
    x: event.clientX,
    y: event.clientY,
    type: props.contentType,
    groupData: props.groupData,
    weekData: props.weekData,
    slot: props.content,
  });
};

/** Fond du créneau à la couleur de son type, un peu plus foncé au survol. */
const slotColors = computed(() => {
  if (!props.contentType) return {};
  const background = courseBackground(colors.value, props.contentType);
  return { '--slot-bg': background, '--slot-bg-hover': shadeColor(background, -8) };
});

const teacherCodeDisplay = computed(() => {
  if (props.content.isAutonomous) {
    return '/';
  }
  if (!props.content.teacherCodes || props.content.teacherCodes.length === 0) {
    return '—';
  }

  return props.content.teacherCodes.join(' / ');
});
</script>

<template>
  <div
    :draggable="!readonly && contentType !== null"
    :title="readonly ? undefined : 'Glisser sur une autre case pour copier. Clic droit : menu.'"
    :class="[
      'calendar-slot relative flex items-center justify-center cursor-pointer transition-colors duration-150 group',
      stacked ? 'h-6 w-full shrink-0 rounded px-1' : 'h-full border-r-2 border-r-gray-200',
      !stacked && (contentType === SlotType.CM ? 'px-1' : 'px-2'),
      {
        'calendar-slot--typed': contentType !== null,
        neutralized: content.isNeutralized,
      },
    ]"
    :style="{ ...widthStyle, ...slotColors }"
    @dblclick.stop="openEditPopup"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @contextmenu="handleContextMenu"
  >
    <p class="text-gray-600 text-ellipsis overflow-hidden text-nowrap text-sm font-semibold">
      {{ teacherCodeDisplay }} - {{ content.hours }}h
    </p>

    <button
      v-if="!readonly"
      type="button"
      class="absolute top-0.5 right-0.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white/80 text-slate-700 opacity-0 transition-opacity hover:bg-white group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 [@media(hover:none)]:opacity-100"
      aria-label="Modifier le créneau"
      title="Modifier le créneau"
      @click.stop="openEditPopup"
    >
      <Pencil :size="14" />
    </button>
  </div>
</template>

<style scoped>
.calendar-slot--typed {
  background-color: var(--slot-bg);
}

.calendar-slot--typed:hover {
  background-color: var(--slot-bg-hover);
}

.neutralized {
  filter: brightness(0.8);
  background-image: repeating-linear-gradient(
    45deg,
    transparent,
    transparent 10px,
    rgba(255, 150, 150, 1) 10px,
    rgba(255, 150, 150, 1) 12px
  );
}
</style>
