<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from '@/ui/Icon.vue';
import {
  reservedMinutes,
  tiersTempsMarks,
  tiersTempsSummary,
} from '@/features/timetable/tiersTempsMarks';
import type {
  EdtEvent,
  EdtEventType,
  EventDropPayload,
  EventHoverSource,
  GroupRow,
} from '@/types/models/edt';
import { teacherFullNames } from './teacherNames';
import { dayRowHeight, displaySizes } from './displaySizes';
import {
  DAYS,
  END_HOUR,
  END_MINUTES,
  SATURDAY_CLOSING_MINUTES,
  SLOT_MINUTES,
  START_HOUR,
  START_MINUTES,
  TOTAL_SLOTS,
  eventsOverlap,
  extractResourceCode,
  formatTime,
  parseTimeToMinutes,
  pointerMinutesAt,
  shadeColor,
} from './gridTime';
import type { PlacementRefusal } from './placementRefusal';
import { postponedFromWeek } from './postponement';
import { useGridSpace } from './useGridSpace';
import { useTimetableGrid } from './useTimetableGrid';
import { groupBands, gridLineVars, hourLinesStyle, leafRows } from './gridBands';
import { History, Pencil } from 'lucide-vue-next';
import { themeColors } from '@/css/theme';
import { courseBackground, courseColorKey } from '@/composables/useCourseTypeColors';

/** Cours tel que la grille le dessine : une partie par salle. */
interface DisplayEvent extends EventHoverSource {
  key: string;
  style: ReturnType<typeof computeEventStyle>;
  tiersTempsMarkerLeft: number | null;
  tiersTempsEndTime: string | null;
  resourceCode: string;
  courseType: EdtEventType;
  courseSummary: string;
  /** Carte sur plusieurs lignes de groupes : assez haute pour un texte sur deux lignes. */
  isTall: boolean;
}

/** Une ligne de la grille : un jour, avec ses cours. */
interface DayRow {
  day: string;
  dayIndex: number;
  rowId: string;
  rowLabel: string;
  groupType: string;
  isFirstRowForDay: boolean;
  events: DisplayEvent[];
}

const props = defineProps<{
  events: EdtEvent[];
  highlightedGroup?: string | null;
  title?: string;
  isEditMode?: boolean;
  externalDraggedEvent?: EdtEvent | null;
  isExporting?: boolean;
  promoLabel?: string;
  groupRows?: GroupRow[];
  emptyMessage?: string | null;
  /** Vue compacte : créneaux plus serrés pour que toute la promotion tienne à l'écran. */
  compact?: boolean;
  /** Semaine réalisée : un flocon rappelle que l'emploi du temps est gelé. */
  frozen?: boolean;
}>();

// L'export PDF garde toujours les tailles habituelles.
const isCompactView = computed(() => (props.compact ?? false) && !props.isExporting);
const wrapper = ref<HTMLElement | null>(null);
const gridSpace = useGridSpace(wrapper);
const sizes = computed(() => displaySizes(isCompactView.value, gridSpace.value));
const slotWidth = computed(() => sizes.value.slotWidth);

const emit = defineEmits<{
  (e: 'event-drop', payload: EventDropPayload): void;
  (e: 'refresh'): void;
  (e: 'placement-refused', refusal: PlacementRefusal): void;
}>();

const {
  typeColors,
  hasEvents,
  hoveredEventInfo,
  onEventMouseEnter,
  onEventMouseLeave,
  hoveredSlot,
  activeDraggedEvent,
  onDragStart,
  onDragEnd,
  onDragLeave,
  isSlotAvailable,
  isSlotForceable,
  zonesOf,
  snappedTime,
  occupiedMinutes,
  dropAt,
  openEditPopup,
  moveToWaitingZone,
} = useTimetableGrid<{ day: string; rowId: string; time: string }>(props, emit);

const onDragOverRow = (e: DragEvent, row: { day: string; rowId?: string }) => {
  if (!props.isEditMode) return;

  e.preventDefault();

  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const time = snappedTime(row.day, pointerMinutesAt(e.clientX - rect.left, slotWidth.value));

  if (time === null) {
    hoveredSlot.value = null;
    return;
  }

  hoveredSlot.value = { day: row.day, rowId: row.rowId ?? row.day, time };
};

const onDropRow = (e: DragEvent, row: { day: string; rowId?: string }) => {
  if (!props.isEditMode) return;

  e.stopPropagation();

  const data = e.dataTransfer?.getData('application/json');
  if (!data) return;

  const event = JSON.parse(data) as EdtEvent;
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  dropAt(event, row.day, pointerMinutesAt(e.clientX - rect.left, slotWidth.value));
};

const gridWidth = computed(() => {
  return TOTAL_SLOTS * slotWidth.value;
});

/** Traits des heures, dessinés au-dessus des bandes de groupes. */
const hourLinesOverlayStyle = computed(() => {
  // À l'export, la vue compacte est désactivée : `slotWidth` vaut alors la largeur normale.
  if (props.isExporting) {
    const { hour, halfHour } = themeColors.grid.line;
    return {
      backgroundImage: `linear-gradient(to right, ${hour} 1px, transparent 1px), linear-gradient(to right, ${halfHour} 1px, transparent 1px)`,
      backgroundSize: `${slotWidth.value * 2}px 100%, ${slotWidth.value}px 100%`,
    };
  }
  return hourLinesStyle(slotWidth.value, 'horizontal');
});

/**
 * Heures au-dessus de la grille, centrées sur leur trait ; la première commence après le bord
 * gauche de la grille et la dernière finit avant le bord droit, pour qu'aucun trait ne les coupe.
 */
const hourLabels = computed(() => {
  const hours = [];
  for (let h = START_HOUR; h <= END_HOUR; h++) {
    const slotIndex = (h * 60 - START_MINUTES) / SLOT_MINUTES;
    let edge: 'start' | 'end' | null = null;
    if (h === START_HOUR) edge = 'start';
    else if (h === END_HOUR) edge = 'end';
    hours.push({
      hour: h,
      label: `${h}h`,
      position: slotIndex * slotWidth.value,
      edge,
    });
  }
  return hours;
});

const formatCourseSummary = (teachingTitle: string, professorNames: string, roomName: string) => {
  const code = extractResourceCode(teachingTitle);
  const profs = professorNames?.trim() ? professorNames : 'N/A';
  const room = roomName?.trim() ? roomName : 'N/A';
  return `${code} - ${profs} - ${room}`;
};

const sortEventsByStart = (events: EdtEvent[]): EdtEvent[] => {
  return [...events].sort((a, b) => {
    const startA = a.start_time ? parseTimeToMinutes(a.start_time) : 0;
    const startB = b.start_time ? parseTimeToMinutes(b.start_time) : 0;
    return startA - startB;
  });
};

const leafGroupRows = computed(() => leafRows(props.groupRows));

/** Une bande par groupe : le nom du groupe une fois, ses sous-groupes à côté. */
const bands = computed(() => groupBands(props.groupRows));
const bandLeaves = computed(() => bands.value.flatMap((band) => band.leaves));

const getVerticalLaneForEvent = (event: EdtEvent): { lane: number; totalLanes: number } => {
  if (!props.groupRows || props.groupRows.length === 0) {
    return { lane: 0, totalLanes: 1 };
  }

  const leaves = leafGroupRows.value;
  const totalLanes = leaves.length || 1;

  const promoRow = props.groupRows.find((r) => r.type === 'promotion');
  if (promoRow && (event.cible ?? []).includes(promoRow.name)) {
    return { lane: 0, totalLanes };
  }

  if (event.type === 'CM') {
    return { lane: 0, totalLanes };
  }

  let firstMatchIndex = -1;
  let matchCount = 0;
  for (let i = 0; i < leaves.length; i++) {
    const leaf = leaves[i];
    const isMatch = (event.cible ?? []).some((c) => leaf.name === c || leaf.name.startsWith(c));
    if (isMatch) {
      if (firstMatchIndex === -1) firstMatchIndex = i;
      matchCount++;
    }
  }

  if (firstMatchIndex !== -1) {
    return { lane: firstMatchIndex, totalLanes: matchCount };
  }

  if (!event.group_id && !event.subgroup_id) {
    return { lane: 0, totalLanes };
  }

  return { lane: 0, totalLanes: 1 };
};

const buildDisplayEvents = (events: EdtEvent[], allGroupRows: GroupRow[], keyPrefix: string) => {
  const displayEvents: DisplayEvent[] = [];
  const totalVerticalLanes = leafGroupRows.value.length || 1;

  const timeGroups = new Map<string, EdtEvent[]>();
  events.forEach((event) => {
    const startTime = event.start_time ?? '00:00';
    if (!timeGroups.has(startTime)) {
      timeGroups.set(startTime, []);
    }
    timeGroups.get(startTime)!.push(event);
  });

  timeGroups.forEach((overlappingEvents, _startTime) => {
    const sortedByLane = overlappingEvents
      .map((event) => ({
        event,
        ...getVerticalLaneForEvent(event),
      }))
      .sort((a, b) => a.lane - b.lane);

    sortedByLane.forEach((eventData, index) => {
      const event = eventData.event;
      const startTimeStr = event.start_time ? event.start_time.substring(0, 5) : 'N/A';
      const endTime = event.start_time
        ? formatTime(parseTimeToMinutes(event.start_time) + event.duration)
        : 'N/A';
      const professorNames = event.is_autonomous
        ? '/'
        : event.teachers.map((t) => t.user.acronym).join(', ');
      const teachingTitle = event.teaching?.title || 'N/A';
      const courseType = event.type || 'CM';
      const resourceCode = extractResourceCode(teachingTitle);
      const marks = tiersTempsMarks(event);
      const tiersTempsMarkerLeft = marks
        ? (marks.withoutMinutes / SLOT_MINUTES) * slotWidth.value
        : null;
      const tiersTempsEndTime = marks
        ? formatTime(parseTimeToMinutes(startTimeStr) + marks.withMinutes)
        : null;

      // Un cours sur plusieurs salles reste un seul bloc, pour tout son public, avec ses salles à la suite
      displayEvents.push({
        key: `${keyPrefix}-${event.id}-${startTimeStr}-${index}`,
        event,
        style: computeEventStyle(
          event,
          eventData.lane,
          eventData.totalLanes,
          false,
          totalVerticalLanes,
        ),
        startTime: startTimeStr,
        endTime,
        tiersTempsMarkerLeft,
        tiersTempsEndTime,
        professorNames,
        resourceCode,
        courseType,
        courseSummary: formatCourseSummary(teachingTitle, professorNames, event.salle || 'N/A'),
        isTall: eventData.totalLanes > 1,
      });
    });
  });

  return displayEvents;
};

const dayRows = computed(() => {
  if (props.groupRows && props.groupRows.length > 0) {
    const rows: DayRow[] = [];

    DAYS.forEach((dayName, dayIndex) => {
      const dayEvents = sortEventsByStart(
        props.events.filter((event) => event.day_id === dayIndex),
      );

      rows.push({
        day: dayName,
        dayIndex,
        rowId: `day-${dayIndex}`,
        rowLabel: props.promoLabel ?? 'Tous',
        groupType: 'promotion',
        isFirstRowForDay: true,
        events: buildDisplayEvents(dayEvents, props.groupRows ?? [], `${dayIndex}`),
      });
    });

    return rows;
  }

  return DAYS.map((day, dayIndex) => {
    const dayEvents = sortEventsByStart(props.events.filter((event) => event.day_id === dayIndex));
    const eventsWithLanes = calculateEventLanes(dayEvents);

    return {
      day,
      dayIndex,
      rowId: `day-${dayIndex}`,
      rowLabel: 'Général',
      groupType: 'default',
      isFirstRowForDay: true,
      events: eventsWithLanes.map((eventData, index) => {
        const startTime = eventData.event.start_time
          ? eventData.event.start_time.substring(0, 5)
          : 'N/A';
        const endTime = eventData.event.start_time
          ? formatTime(parseTimeToMinutes(eventData.event.start_time) + eventData.event.duration)
          : 'N/A';
        const professorNames = eventData.event.is_autonomous
          ? '/'
          : eventData.event.teachers.map((t) => t.user.acronym).join(', ');
        const teachingTitle = eventData.event.teaching?.title || 'N/A';
        const courseType = eventData.event.type || 'CM';
        const resourceCode = extractResourceCode(teachingTitle);
        const marks = tiersTempsMarks(eventData.event);
        const tiersTempsMarkerLeft = marks
          ? (marks.withoutMinutes / SLOT_MINUTES) * slotWidth.value
          : null;
        const tiersTempsEndTime = marks
          ? formatTime(parseTimeToMinutes(startTime) + marks.withMinutes)
          : null;

        return {
          key: `${dayIndex}-${eventData.event.id}-${startTime}-${index}`,
          event: eventData.event,
          style: computeEventStyle(eventData.event, eventData.lane, eventData.totalLanes, false, 1),
          startTime,
          endTime,
          tiersTempsMarkerLeft,
          tiersTempsEndTime,
          professorNames,
          resourceCode,
          courseType,
          courseSummary: formatCourseSummary(
            teachingTitle,
            professorNames,
            eventData.event.salle || 'N/A',
          ),
          isTall: eventData.totalLanes === 1,
        };
      }),
    };
  });
});

function calculateEventLanes(
  events: EdtEvent[],
): Array<{ event: EdtEvent; lane: number; totalLanes: number }> {
  if (events.length === 0) return [];

  const groups: Array<{
    events: EdtEvent[];
    lanes: Map<EdtEvent, number>;
    totalLanes: number;
  }> = [];

  events.forEach((event) => {
    const overlappingGroups = groups.filter((group) =>
      group.events.some((e) => eventsOverlap(e, event)),
    );

    if (overlappingGroups.length === 0) {
      const newGroup = {
        events: [event],
        lanes: new Map([[event, 0]]),
        totalLanes: 1,
      };
      groups.push(newGroup);
    } else if (overlappingGroups.length === 1) {
      const group = overlappingGroups[0];
      group.events.push(event);

      const usedLanes = new Set<number>();
      group.events.forEach((e) => {
        if (eventsOverlap(e, event) && e !== event) {
          const lane = group.lanes.get(e);
          if (lane !== undefined) usedLanes.add(lane);
        }
      });

      let lane = 0;
      while (usedLanes.has(lane)) {
        lane++;
      }

      group.lanes.set(event, lane);
      group.totalLanes = Math.max(group.totalLanes, lane + 1);
    } else {
      const mergedGroup = {
        events: [event],
        lanes: new Map<EdtEvent, number>([[event, 0]]),
        totalLanes: 1,
      };

      overlappingGroups.forEach((group) => {
        group.events.forEach((e) => {
          if (!mergedGroup.events.includes(e)) {
            mergedGroup.events.push(e);
            const lane = group.lanes.get(e) ?? 0;
            mergedGroup.lanes.set(e, lane);
            mergedGroup.totalLanes = Math.max(mergedGroup.totalLanes, lane + 1);
          }
        });
        const index = groups.indexOf(group);
        if (index > -1) groups.splice(index, 1);
      });

      mergedGroup.events.sort((a, b) => parseTimeToMinutes(a.debut) - parseTimeToMinutes(b.debut));
      mergedGroup.lanes.clear();
      mergedGroup.totalLanes = 1;

      mergedGroup.events.forEach((e) => {
        const usedLanes = new Set<number>();
        mergedGroup.events.forEach((other) => {
          if (eventsOverlap(e, other) && other !== e && mergedGroup.lanes.has(other)) {
            const lane = mergedGroup.lanes.get(other);
            if (lane !== undefined) usedLanes.add(lane);
          }
        });

        let lane = 0;
        while (usedLanes.has(lane)) {
          lane++;
        }

        mergedGroup.lanes.set(e, lane);
        mergedGroup.totalLanes = Math.max(mergedGroup.totalLanes, lane + 1);
      });

      groups.push(mergedGroup);
    }
  });

  return events.map((event) => {
    const group = groups.find((g) => g.events.includes(event));
    return {
      event,
      lane: group?.lanes.get(event) ?? 0,
      totalLanes: group?.totalLanes ?? 1,
    };
  });
}

function computeEventStyle(
  event: EdtEvent,
  verticalLane: number = 0,
  verticalSpan: number = 1,
  _isGroupView: boolean = false,
  totalVerticalLanes: number = 1,
) {
  const eventStart = event.start_time ? parseTimeToMinutes(event.start_time) : 0;
  // Une évaluation au tiers temps ajouté occupe la grille jusqu'à la fin du tiers temps, pas
  // seulement sa durée : le repère et le texte à l'intérieur du bloc montrent les deux.
  const duree = reservedMinutes(event);
  const eventEnd = Math.max(eventStart + SLOT_MINUTES, eventStart + duree);

  const boundedStart = Math.max(eventStart, START_MINUTES);
  const boundedEnd = Math.min(eventEnd, END_MINUTES);

  const startOffset = Math.max(boundedStart - START_MINUTES, 0);
  const left = (startOffset / SLOT_MINUTES) * slotWidth.value + 3;

  const duration = Math.max(boundedEnd - boundedStart, SLOT_MINUTES);
  const width = (duration / SLOT_MINUTES) * slotWidth.value - 6;

  const background = courseBackground(
    typeColors.value,
    courseColorKey(event.type, event.teaching?.title),
    Boolean(event.is_evaluation),
  );

  const laneHeight = totalVerticalLanes > 0 ? 100 / totalVerticalLanes : 100;
  const topPosition = verticalLane * laneHeight;
  const heightSpan = verticalSpan * laneHeight;

  return {
    left: `${left}px`,
    width: `${Math.max(width, 2)}px`,
    top: `calc(${topPosition}% + 2px)`,
    height: `calc(${heightSpan}% - 4px)`,
    '--event-background': background,
    backgroundColor: background,
    borderColor: shadeColor(background, -18),
  };
}

/** Position verticale (top/height) des zones de dépôt et du fantôme pour le cours déplacé. */
const draggedZoneVerticalStyle = computed(() => {
  if (!activeDraggedEvent.value || !props.groupRows || props.groupRows.length === 0) {
    return { top: '0%', height: '100%' };
  }
  const totalLeafRows = leafGroupRows.value.length || 1;
  const { lane, totalLanes: span } = getVerticalLaneForEvent(activeDraggedEvent.value);
  const laneHeight = 100 / totalLeafRows;
  return {
    top: `${lane * laneHeight}%`,
    height: `${span * laneHeight}%`,
  };
});

/** Zones du jour où chaque créneau vérifie `matches`, en position dans la ligne. */
const getZones = (day: string, matches: (day: string, time: string) => boolean) =>
  zonesOf(day, matches, slotWidth.value).map((zone) => ({
    left: `${zone.offset}px`,
    width: `${zone.size}px`,
    ...draggedZoneVerticalStyle.value,
  }));

const ghostStyle = computed(() => {
  if (!hoveredSlot.value || !activeDraggedEvent.value) return null;

  const start = parseTimeToMinutes(hoveredSlot.value.time);
  const end = start + occupiedMinutes(activeDraggedEvent.value);

  const boundedStart = Math.max(start, START_MINUTES);
  const boundedEnd = Math.min(end, END_MINUTES);

  const startOffset = Math.max(boundedStart - START_MINUTES, 0);
  const durationMinutes = Math.max(boundedEnd - boundedStart, SLOT_MINUTES);

  const left = (startOffset / SLOT_MINUTES) * slotWidth.value;
  const width = (durationMinutes / SLOT_MINUTES) * slotWidth.value;

  const isAvailable = isSlotAvailable(hoveredSlot.value.day, hoveredSlot.value.time);

  return {
    left: `${left}px`,
    width: `${width}px`,
    ...draggedZoneVerticalStyle.value,
    zIndex: 50,
    backgroundColor: isAvailable ? 'rgba(34, 197, 94, 0.22)' : 'rgba(245, 158, 11, 0.2)',
    borderColor: isAvailable ? '#15803d' : 'rgba(217, 119, 6, 0.9)',
    borderStyle: isAvailable ? 'solid' : 'dashed',
    color: isAvailable ? '#14532d' : '#78350f',
  };
});

/** Où le cours tiré se poserait : « Mardi 17:30 – 19:30 ». */
const ghostLabel = computed(() => {
  if (!hoveredSlot.value || !activeDraggedEvent.value) return '';
  const start = parseTimeToMinutes(hoveredSlot.value.time);
  const end = formatTime(start + activeDraggedEvent.value.duration);
  const code = extractResourceCode(activeDraggedEvent.value.teaching?.title ?? '');
  return `${code} · ${hoveredSlot.value.day} ${hoveredSlot.value.time} – ${end}`;
});
</script>

<template>
  <div>
    <div
      v-if="hasEvents"
      ref="wrapper"
      class="horizontal-timetable-wrapper"
      :class="{ 'is-exporting': isExporting, 'is-compact': isCompactView }"
      :style="{
        ...gridLineVars,
        '--day-row-min-height': `${dayRowHeight(sizes, leafGroupRows.length)}px`,
      }"
    >
      <div class="horizontal-grid">
        <div class="horizontal-header">
          <div class="horizontal-header__day-label">
            <span
              v-if="frozen && !isExporting"
              class="horizontal-header__frozen"
              title="Semaine réalisée : l'emploi du temps est gelé"
              role="img"
              aria-label="Semaine réalisée : l'emploi du temps est gelé"
            >
              <Icon name="Snowflake" :size="18" color="#3b82f6" />
            </span>
          </div>
          <div
            v-if="groupRows && groupRows.length > 0"
            class="horizontal-header__groups-sidebar"
          ></div>
          <div class="horizontal-header__timeline" :style="{ width: `${gridWidth}px` }">
            <div
              v-for="hour in hourLabels"
              :key="hour.hour"
              class="horizontal-hour-label"
              :class="hour.edge && `horizontal-hour-label--${hour.edge}`"
              :style="{ left: `${hour.position}px` }"
            >
              {{ hour.label }}
            </div>
          </div>
        </div>

        <div class="horizontal-body">
          <div v-for="row in dayRows" :key="row.rowId" class="horizontal-row">
            <div class="horizontal-row__day-label">
              <div class="horizontal-row__day-content">
                <span class="horizontal-row__day-name">{{ row.day }}</span>
              </div>
            </div>
            <div v-if="bands.length > 0" class="horizontal-row__groups-sidebar">
              <div
                v-for="band in bands"
                :key="band.name"
                class="horizontal-row__band"
                :class="{ 'horizontal-row__band--first': band.leaves[0]?.edge === 'none' }"
                :style="{ flexGrow: band.leaves.length }"
              >
                <div
                  class="horizontal-row__band-name"
                  :style="{ backgroundColor: band.labelBackground }"
                >
                  {{ band.name }}
                </div>
                <div v-if="band.hasLeafLabels" class="horizontal-row__band-leaves">
                  <div
                    v-for="leaf in band.leaves"
                    :key="leaf.id"
                    class="horizontal-row__group-item"
                    :style="{ backgroundColor: leaf.background }"
                  >
                    {{ leaf.label }}
                  </div>
                </div>
              </div>
            </div>
            <div
              class="horizontal-row__lanes"
              data-grid-area
              :style="{ width: `${gridWidth}px` }"
              @dragover="onDragOverRow($event, row)"
              @dragleave="onDragLeave"
              @drop="onDropRow($event, row)"
            >
              <div
                v-for="leaf in bandLeaves"
                :key="`bande-${row.rowId}-${leaf.id}`"
                class="horizontal-band"
                :class="`horizontal-band--${leaf.edge}`"
                :style="{
                  top: `${(leaf.index * 100) / bandLeaves.length}%`,
                  height: `${100 / bandLeaves.length}%`,
                  backgroundColor: leaf.background,
                }"
              />
              <div class="horizontal-hour-lines" :style="hourLinesOverlayStyle" />
              <div
                v-if="row.day === 'Samedi'"
                class="horizontal-blocked-zone"
                :class="{ 'is-exporting': isExporting }"
                :style="{
                  left: `${((SATURDAY_CLOSING_MINUTES - START_MINUTES) / SLOT_MINUTES) * slotWidth}px`,
                  width: `${((END_MINUTES - SATURDAY_CLOSING_MINUTES) / SLOT_MINUTES) * slotWidth}px`,
                }"
              />
              <div
                v-else
                class="horizontal-blocked-zone"
                :class="{ 'is-exporting': isExporting }"
                :style="{
                  left: `${((19 * 60 + 30 - START_MINUTES) / SLOT_MINUTES) * slotWidth}px`,
                  width: `${((END_MINUTES - (19 * 60 + 30)) / SLOT_MINUTES) * slotWidth}px`,
                }"
              />
              <template v-if="activeDraggedEvent">
                <div
                  v-for="(zone, i) in getZones(row.day, isSlotAvailable)"
                  :key="`available-${row.day}-${i}`"
                  class="timetable-available-zone-horizontal"
                  :style="zone"
                />
                <div
                  v-for="(zone, i) in getZones(row.day, isSlotForceable)"
                  :key="`forceable-${row.day}-${i}`"
                  class="timetable-forceable-zone-horizontal"
                  :style="zone"
                />
              </template>

              <div
                v-if="hoveredSlot?.rowId === row.rowId && activeDraggedEvent && ghostStyle"
                class="horizontal-ghost-event"
                :style="ghostStyle"
              >
                <div class="text-xs font-bold px-1 truncate">
                  {{ ghostLabel }}
                </div>
              </div>

              <div
                v-for="item in row.events"
                :key="item.key"
                class="horizontal-event transition-all group"
                :class="{
                  'cursor-move hover:opacity-90 hover:ring-2 hover:ring-amber-400 hover:ring-offset-1 hover:z-10':
                    isEditMode,
                  'is-exporting': isExporting,
                }"
                :style="item.style"
                :draggable="isEditMode"
                @dragstart="onDragStart($event, item.event)"
                @dragend="onDragEnd"
                @mouseenter="onEventMouseEnter($event, item)"
                @mouseleave="onEventMouseLeave"
                @dblclick.stop="openEditPopup(item.event)"
                @contextmenu.prevent="moveToWaitingZone(item.event)"
              >
                <button
                  v-if="isEditMode"
                  type="button"
                  class="absolute top-0.5 right-0.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white/80 text-slate-700 opacity-0 transition-opacity hover:bg-white group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 [@media(hover:none)]:opacity-100"
                  aria-label="Modifier le créneau"
                  title="Modifier le créneau"
                  @click.stop="openEditPopup(item.event)"
                >
                  <Pencil :size="14" />
                </button>
                <!-- Fin de la durée normale : le bloc continue pour le tiers temps -->
                <div
                  v-if="item.tiersTempsMarkerLeft !== null"
                  class="horizontal-event__tiers-temps-marker"
                  :style="{ left: `${item.tiersTempsMarkerLeft}px` }"
                />
                <div class="horizontal-event__content">
                  <!-- Une seule ligne pour un sous-groupe : sa carte ne fait que 23 px de haut, trop
                       peu pour mettre le tiers temps en dessous. -->
                  <p
                    class="horizontal-event__summary"
                    :class="isExporting ? null : item.isTall ? 'line-clamp-2' : 'truncate'"
                    :title="
                      item.tiersTempsEndTime
                        ? `${item.courseSummary} · Tiers temps jusqu'à ${item.tiersTempsEndTime}`
                        : undefined
                    "
                  >
                    <span
                      v-if="!isExporting && postponedFromWeek(item.event.postponement)"
                      class="horizontal-event__postponed"
                      :title="`Reporté depuis ${postponedFromWeek(item.event.postponement)}`"
                    >
                      <History :size="11" aria-hidden="true" />
                      <span class="sr-only">Reporté depuis</span>
                      {{ postponedFromWeek(item.event.postponement) }}
                    </span>
                    {{ item.courseSummary
                    }}<span v-if="item.tiersTempsEndTime" class="horizontal-event__tiers-temps">
                      · TT {{ item.tiersTempsEndTime }}</span
                    >
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="p-8 text-center text-slate-500">
      {{ emptyMessage || 'Aucun créneau disponible pour la sélection actuelle.' }}
    </div>

    <!-- Tooltip -->
    <div
      v-if="hoveredEventInfo"
      class="fixed z-50 p-3 bg-white rounded-lg shadow-xl border border-slate-200 pointer-events-none min-w-[200px]"
      :style="hoveredEventInfo.style"
    >
      <p class="font-bold text-sm mb-1 text-slate-900">
        {{ hoveredEventInfo.event.teaching?.title ?? 'Sans titre' }}
      </p>
      <p class="text-xs text-slate-600 mb-1">{{ hoveredEventInfo.event.type }}</p>
      <p class="text-xs text-slate-600 mb-1">
        {{ hoveredEventInfo.startTime }} - {{ hoveredEventInfo.endTime }}
      </p>
      <p
        v-for="line in tiersTempsSummary(hoveredEventInfo.event, hoveredEventInfo.startTime)"
        :key="line"
        class="text-xs text-slate-600 mb-1"
      >
        {{ line }}
      </p>
      <p class="text-xs text-slate-800 mb-0.5 font-medium">
        {{ teacherFullNames(hoveredEventInfo.event) }}
      </p>
      <p class="text-xs text-slate-800 mb-0.5">{{ hoveredEventInfo.event.salle }}</p>
      <p
        v-if="hoveredEventInfo.event.cible && hoveredEventInfo.event.cible.length > 0"
        class="text-xs text-slate-500 italic mt-1"
      >
        {{ hoveredEventInfo.event.cible.join(', ') }}
      </p>
      <p
        v-if="postponedFromWeek(hoveredEventInfo.event.postponement)"
        class="mt-2 flex items-center gap-1.5 border-t border-slate-200 pt-2 text-xs font-semibold text-violet-800"
      >
        <History :size="14" aria-hidden="true" />
        Reporté depuis {{ postponedFromWeek(hoveredEventInfo.event.postponement) }}
      </p>
    </div>
  </div>
</template>

<style scoped>
/* Possible après confirmation (une règle est enfreinte) : orange, en pointillés pour se
   distinguer du vert même sans percevoir les couleurs. */
.timetable-forceable-zone-horizontal {
  position: absolute;
  top: 0;
  bottom: 0;
  background: rgba(245, 158, 11, 0.15);
  border: 3px dashed rgba(245, 158, 11, 0.7);
  border-radius: 0.5rem;
  pointer-events: none;
  z-index: 2;
}

.timetable-available-zone-horizontal {
  position: absolute;
  top: 0;
  bottom: 0;
  background: rgba(34, 197, 94, 0.15);
  border: 3px solid rgba(34, 197, 94, 0.6);
  border-radius: 0.5rem;
  pointer-events: none;
  z-index: 2;
}

.horizontal-timetable-wrapper {
  padding: 1rem;
  overflow-x: auto;
}

.horizontal-timetable-wrapper.is-exporting {
  overflow-x: visible;
  width: max-content;
  padding: 0.4rem;
  background-color: white;
}

.horizontal-grid {
  display: flex;
  flex-direction: column;
  min-width: max-content;
}

.horizontal-header {
  display: flex;
  border-bottom: 2px solid var(--grid-line-day);
}

.horizontal-header__day-label {
  width: 85px;
  flex-shrink: 0;
  border-right: 2px solid var(--grid-line-day);
  display: flex;
  align-items: center;
  justify-content: center;
}

.horizontal-header__frozen {
  display: inline-flex;
}

.horizontal-header__groups-sidebar {
  width: 100px;
  flex-shrink: 0;
  border-right: 1px solid var(--grid-line-group);
}

.horizontal-header__timeline {
  position: relative;
  height: 30px;
}

.horizontal-hour-label {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  background-color: white;
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
}

.horizontal-hour-label--start {
  transform: translate(2px, -50%);
}

.horizontal-hour-label--end {
  transform: translate(calc(-100% - 2px), -50%);
}

.horizontal-day-section {
  border-left: 2px solid #94a3b8;
  display: flex;
  flex-direction: column;
}

.horizontal-day-section:first-child {
  border-left: none;
}

.horizontal-day-header {
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.8rem;
  color: #1f2937;
  border-bottom: 1px solid #cbd5e1;
  background-color: #f8fafc;
}

.horizontal-day-slots {
  display: flex;
  flex: 1;
}

.horizontal-body {
  display: flex;
  flex-direction: column;
}

.horizontal-row {
  display: flex;
  border-bottom: 2px solid var(--grid-line-day);
  min-height: var(--day-row-min-height, 110px);
}

.horizontal-timetable-wrapper.is-exporting .horizontal-row {
  min-height: 125px;
}

.horizontal-row:last-child {
  border-bottom: none;
}

.horizontal-row__day-label {
  width: 85px;
  flex-shrink: 0;
  display: flex;
  align-items: stretch;
  justify-content: center;
  font-weight: 600;
  color: #1f2937;
  background-color: #f8fafc;
  border-right: 2px solid var(--grid-line-day);
  padding: 0.35rem;
}

.horizontal-row__day-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1rem;
  width: 100%;
}

.horizontal-row__day-name {
  font-size: 0.85rem;
}

.horizontal-row__promo-label {
  font-size: 0.7rem;
  font-weight: 500;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.horizontal-row__day-placeholder {
  width: 100%;
}

.horizontal-row__groups-sidebar {
  width: 100px;
  flex-shrink: 0;
  border-right: 1px solid var(--grid-line-group);
  display: flex;
  flex-direction: column;
}

/* Un groupe : son nom une fois, ses sous-groupes à droite, à la hauteur de leurs lignes. */
.horizontal-row__band {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  border-top: 1px solid var(--grid-line-group);
}

.horizontal-row__band--first {
  border-top: none;
}

.horizontal-row__band-name {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: 700;
  color: #0f172a;
}

.horizontal-row__band-leaves {
  flex: 0 0 40px;
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--grid-line-subgroup);
}

.horizontal-row__group-item {
  flex: 1 1 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
  border-top: 1px solid var(--grid-line-subgroup);
  padding: 0 0.25rem;
  text-align: center;
}

.horizontal-row__group-item:first-child {
  border-top: none;
}

/* Vue compacte : la hauteur d'un jour dépend de la liste des groupes, on la resserre aussi. */
.horizontal-timetable-wrapper.is-compact .horizontal-row__group-item {
  padding: 0 0.25rem;
  font-size: 0.6875rem;
  line-height: 1.1;
}

.horizontal-timetable-wrapper.is-compact .horizontal-event__summary {
  font-size: 0.6875rem;
  line-height: 1.1;
}

.horizontal-row__lanes {
  position: relative;
}

/* Bande d'un sous-groupe, sous les traits des heures et les cours. */
.horizontal-band {
  position: absolute;
  left: 0;
  right: 0;
  pointer-events: none;
}

.horizontal-band--group {
  border-top: 1px solid var(--grid-line-group);
}

.horizontal-band--subgroup {
  border-top: 1px solid var(--grid-line-subgroup);
}

.horizontal-hour-lines {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}

.horizontal-blocked-zone {
  position: absolute;
  top: 0;
  bottom: 0;
  background: repeating-linear-gradient(
    45deg,
    rgba(148, 163, 184, 0.15),
    rgba(148, 163, 184, 0.15) 10px,
    rgba(203, 213, 225, 0.15) 10px,
    rgba(203, 213, 225, 0.15) 20px
  );
  pointer-events: none;
  z-index: 1;
}

.horizontal-blocked-zone.is-exporting {
  background: rgba(203, 213, 225, 0.3);
  background-image: none;
}

.horizontal-event__postponed {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-right: 3px;
  padding: 0 4px 0 2px;
  border: 1px solid #c4b5fd;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.85);
  color: #5b21b6;
  font-size: 10px;
  font-weight: 700;
  line-height: 13px;
  vertical-align: 1px;
}

.horizontal-ghost-event {
  position: absolute;
  background-color: rgba(59, 130, 246, 0.12);
  border: 2px dashed rgba(59, 130, 246, 0.4);
  border-radius: 0.25rem;
  pointer-events: none;
  transition: all 0.1s ease;
}

.horizontal-event {
  position: absolute;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 1px 3px;
  font-size: 0.75rem;
  line-height: 1.2;
  color: #0f172a;
  z-index: 10;
  white-space: normal;
}

.horizontal-event.is-exporting {
  font-size: 0.64rem;
  line-height: 1.1;
  padding: 2px 2px;
  justify-content: flex-start;
}

.horizontal-event__content {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.horizontal-event__summary {
  font-weight: 600;
  font-size: 0.75rem;
  color: #0f172a;
  word-break: break-word;
  line-height: 1.3;
  /* Le fond passe derrière le texte : les pointillés du tiers temps ne le barrent pas. */
  position: relative;
  width: fit-content;
  max-width: 100%;
  background-color: var(--event-background);
}

/* Fin de la durée normale d'une évaluation : le bloc continue pour le tiers temps. */
.horizontal-event__tiers-temps-marker {
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 2px dashed rgba(31, 41, 55, 0.55);
  pointer-events: none;
}

.horizontal-event__tiers-temps {
  font-style: italic;
  white-space: nowrap;
}

/* L'export dessine le texte quelques pixels plus bas que sa boîte : le fond descend d'autant. */
.horizontal-event.is-exporting .horizontal-event__summary {
  padding-bottom: 0.4em;
}

.horizontal-event.is-exporting .horizontal-event__info {
  font-size: 0.62rem;
  line-height: 1.1;
}

.horizontal-event.is-exporting .horizontal-event__prof {
  font-size: 0.65rem;
  line-height: 1.1;
}
/* Scrollbar styling */
.horizontal-timetable-wrapper::-webkit-scrollbar {
  height: 8px;
}

.horizontal-timetable-wrapper::-webkit-scrollbar-track {
  background: #f1f5f9;
  border-radius: 4px;
}

.horizontal-timetable-wrapper::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 4px;
}

.horizontal-timetable-wrapper::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}
</style>
