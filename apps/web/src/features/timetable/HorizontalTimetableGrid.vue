<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue';
import {
  SATURDAY_CLOSING_TIME,
  dureeReservee,
  dureeTiersTemps,
  timeOfDayToMinutes,
  type PlacementOptionsResponse,
} from '@unilim-edt/shared';
import { isAxiosError } from 'axios';
import { api } from '@/api/client';
import { toPlacementPayload, toSlotType } from '@/services/adapters';
import { getSlotTypes } from '@/services/displayService';
import type {
  EdtEvent,
  EdtEventType,
  EventDropPayload,
  EventHoverSource,
  GroupRow,
} from '@/types/models/edt';
import { refusalMessage } from './placementRefusal';
import { matchingRanges } from './slotZones';
import { teacherFullNames } from './teacherNames';
import { dayRowHeight, displaySizes } from './displaySizes';
import { roomParts, type RoomPart } from './roomParts';
import { useCalendarStore } from '@/stores/calendar';
import { Pencil } from 'lucide-vue-next';
import { themeColors } from '@/css/theme';
import type { CalendarContent } from '@/types/models/calendars';

const DAYS: string[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

const START_HOUR = 8;
const END_HOUR = 20;
const SLOT_MINUTES = 30;
/** Fermeture du samedi (13:00), commune avec l'API et le solveur. */
const SATURDAY_CLOSING_MINUTES = timeOfDayToMinutes(SATURDAY_CLOSING_TIME);

interface SlotType {
  id: number;
  name: string;
  acronym: string;
  color: string;
  order: number;
}

const typeColors = ref<Record<string, string>>({});
const slotTypes = ref<SlotType[]>([]);

/** Cours tel que la grille le dessine : une partie par salle. */
interface DisplayEvent extends EventHoverSource {
  key: string;
  style: ReturnType<typeof computeEventStyle>;
  tiersTempsMarkerLeft: number | null;
  tiersTempsEndTime: string | null;
  resourceCode: string;
  courseType: EdtEventType;
  courseSummary: string;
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
}>();

// L'export PDF garde toujours les tailles habituelles.
const isCompactView = computed(() => (props.compact ?? false) && !props.isExporting);
const sizes = computed(() => displaySizes(isCompactView.value));
const slotWidth = computed(() => sizes.value.slotWidth);

const calendarStore = useCalendarStore();

const emit = defineEmits<{
  (e: 'event-drop', payload: EventDropPayload): void;
  (e: 'refresh'): void;
  (e: 'placement-refused', message: string): void;
}>();

const openEditPopup = (event: EdtEvent) => {
  if (!props.isEditMode) return;

  // Mapping logic
  const content: CalendarContent & { start?: string; day?: number } = {
    id: event.id,
    hours: Number(event.duration) / 60,
    type: toSlotType(event.type),
    isNeutralized: Boolean(event.is_neutralized), // convert number to boolean
    isEvaluation: Boolean(event.is_evaluation),
    isAutonomous: Boolean(event.is_autonomous),
    isLocked: Boolean(event.is_locked),
    isPostponedCopy: event.postponement?.role === 'COPY',
    teachers: event.teachers.map((t) => ({ id: t.id, code: t.user?.acronym ?? t.code ?? '?' })),
    teacherCodes: event.teachers.map((t) => t.user?.acronym ?? t.code ?? '?'),
    assigned_rooms: event.rooms.map((r) => ({ id: r.id, name: r.name })),
    teacherIds: event.teachers.map((t) => t.id),
    weekId: event.week_id,
    teachingId: event.teaching_id,
    start: event.start_time,
    day: event.day_id,
    timetableId: event.id,
    groupId: event.group_id,
    subgroupId: event.subgroup_id,
  };

  calendarStore.showEditCalendarPopup({
    slot: content,
    groupData: {
      id: 0,
      contents: [],
      promotionId: event.promotion_id,
      type: toSlotType(event.type),
    },
    weekData: {
      id: event.week_id,
      week: 0,
      groups: [],
    },
  });
};

const moveToWaitingZone = async (event: EdtEvent) => {
  if (!props.isEditMode) return;

  try {
    // Un cours est soit posé (jour et heure), soit en attente : les deux champs partent ensemble.
    // Passer par l'adaptateur, sinon le jour est envoyé sous un nom que l'API ignore et la base
    // refuse un cours avec un jour mais sans heure (#191).
    await api.patch(
      `/timetable-entries/${event.id}`,
      toPlacementPayload({ dayIndex: null, startTime: null }),
    );
    hoveredEventInfo.value = null;
    emit('refresh');
  } catch (e) {
    console.error(e);
  }
};

onMounted(async () => {
  try {
    const response = { data: await getSlotTypes() };
    slotTypes.value = response.data;

    slotTypes.value.forEach((type: SlotType) => {
      typeColors.value[type.acronym] = type.color;
    });
    // Forcer la couleur SAE même si elle n'est pas en BDD
    typeColors.value['SAE'] = '#A0FFA0';
  } catch (error) {
    console.error('Erreur lors du chargement des types de slots:', error);
    typeColors.value = {
      CM: '#FFFF0C',
      TD: '#FFBBB4',
      TP: '#B4FFFF',
      SAE: '#A0FFA0',
    };
  }
});

const draggedEvent = ref<EdtEvent | null>(null);
const hoveredSlot = ref<{ day: string; rowId: string; time: string } | null>(null);
const hoveredEventInfo = ref<{
  event: EdtEvent;
  style: Record<string, string>;
  startTime: string;
  endTime: string;
  professorNames: string;
} | null>(null);

const activeDraggedEvent = computed(() => draggedEvent.value || props.externalDraggedEvent || null);

const onEventMouseEnter = (e: MouseEvent, item: EventHoverSource) => {
  const target = e.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();

  let top = rect.top - 8;
  let left = rect.left + rect.width / 2;

  if (top < 100) {
    top = rect.bottom + 8;
  }

  hoveredEventInfo.value = {
    event: item.event,
    style: {
      top: `${top}px`,
      left: `${left}px`,
      transform: top < 100 ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
    },
    startTime: item.startTime,
    endTime: item.endTime,
    professorNames: item.professorNames,
  };
};

const onEventMouseLeave = () => {
  hoveredEventInfo.value = null;
};

const onDragStart = (e: DragEvent, event: EdtEvent) => {
  hoveredEventInfo.value = null;
  if (!props.isEditMode) {
    e.preventDefault();
    return;
  }
  draggedEvent.value = event;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/json', JSON.stringify(event));
  }
};

const onDragEnd = () => {
  draggedEvent.value = null;
  hoveredSlot.value = null;
};

const availabilityMap = ref<Record<number, Record<string, boolean>>>({});
// Pourquoi un créneau est refusé, avec le même index que `availabilityMap`.
const reasonsMap = ref<Record<number, Record<string, string>>>({});
// Créneaux refusés seulement pour un enseignant indisponible : on peut y déposer le cours, la page
// demande alors confirmation avant de le placer.
const forceableMap = ref<Record<number, Record<string, true>>>({});
const isLoadingAvailability = ref(false);

watch(
  () => activeDraggedEvent.value,
  async (newEvent) => {
    if (newEvent && props.isEditMode) {
      isLoadingAvailability.value = true;
      try {
        const response = await api.get<PlacementOptionsResponse>(
          `/weeks/${newEvent.week_id}/placement-options`,
          {
            params: {
              timetableId: newEvent.id,
            },
          },
        );
        availabilityMap.value = response.data.availability;
        reasonsMap.value = response.data.reasons ?? {};
        forceableMap.value = response.data.forceable ?? {};
      } catch (error) {
        if (!isAxiosError(error) || error.response?.status !== 501) {
          console.error('Erreur lors du chargement des disponibilités:', error);
        }
        availabilityMap.value = {};
        reasonsMap.value = {};
        forceableMap.value = {};
      } finally {
        isLoadingAvailability.value = false;
      }
    } else {
      availabilityMap.value = {};
      reasonsMap.value = {};
      forceableMap.value = {};
    }
  },
);

const isSlotAvailable = (day: string, time: string): boolean => {
  if (!activeDraggedEvent.value) return false;
  const dayIndex = DAYS.indexOf(day);
  return availabilityMap.value[dayIndex]?.[time] ?? false;
};

/** Le cours peut être déposé ici : créneau libre, ou à confirmer (enseignant indisponible). */
const canDropOnSlot = (day: string, time: string): boolean => {
  if (!activeDraggedEvent.value) return false;
  return isSlotAvailable(day, time) || forceableMap.value[DAYS.indexOf(day)]?.[time] === true;
};

const onDragOverRow = (e: DragEvent, row: { day: string; rowId?: string }) => {
  if (!props.isEditMode) return;

  e.preventDefault();

  const target = e.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const relativeX = e.clientX - rect.left;

  const slotIndex = Math.floor(relativeX / slotWidth.value);
  const clampedIndex = Math.max(0, Math.min(slotIndex, totalSlots - 1));

  const minutes = startMinutes + clampedIndex * SLOT_MINUTES;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;

  if (isBlockedSlot(row.day, time) || !canDropOnSlot(row.day, time)) {
    hoveredSlot.value = null;
    return;
  }

  hoveredSlot.value = { day: row.day, rowId: row.rowId ?? row.day, time };
};

const onDragLeaveRow = (e: DragEvent) => {
  const relatedTarget = e.relatedTarget as HTMLElement;
  const currentTarget = e.currentTarget as HTMLElement;

  if (currentTarget.contains(relatedTarget)) return;

  hoveredSlot.value = null;
};

const onDropRow = (e: DragEvent, row: { day: string; rowId?: string }) => {
  if (!props.isEditMode) return;

  e.stopPropagation();

  const data = e.dataTransfer?.getData('application/json');
  if (!data) return;

  const event = JSON.parse(data) as EdtEvent;

  const currentRowId = row.rowId ?? row.day;
  let time = hoveredSlot.value?.rowId === currentRowId ? hoveredSlot.value.time : null;

  if (!time) {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const relativeX = e.clientX - rect.left;
    const slotIndex = Math.floor(relativeX / slotWidth.value);
    const clampedIndex = Math.max(0, Math.min(slotIndex, totalSlots - 1));
    const minutes = startMinutes + clampedIndex * SLOT_MINUTES;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  }

  const closed = isBlockedSlot(row.day, time);
  if (closed || !canDropOnSlot(row.day, time)) {
    hoveredSlot.value = null;
    draggedEvent.value = null;
    emit(
      'placement-refused',
      refusalMessage({
        day: row.day,
        time,
        closed,
        reason: reasonsMap.value[DAYS.indexOf(row.day)]?.[time],
        unknown: isLoadingAvailability.value || Object.keys(availabilityMap.value).length === 0,
      }),
    );
    return;
  }

  hoveredSlot.value = null;
  draggedEvent.value = null;
  emit('event-drop', { event, day: row.day, time });
};

const startMinutes = START_HOUR * 60;
const endMinutes = END_HOUR * 60;
const totalSlots = Math.ceil((endMinutes - startMinutes) / SLOT_MINUTES);

const gridWidth = computed(() => {
  return totalSlots * slotWidth.value;
});

const gridBackgroundStyle = computed(() => {
  // À l'export, la vue compacte est désactivée : `slotWidth` vaut alors la largeur normale.
  if (props.isExporting) {
    return {
      width: `${gridWidth.value}px`,
      backgroundImage:
        'linear-gradient(to right, rgba(203, 213, 225, 0.5) 1px, rgba(255, 255, 255, 0) 1px)',
      backgroundSize: `${slotWidth.value}px 100%`,
    };
  }

  const width = slotWidth.value * 2;
  const height = 12;
  const halfWidth = slotWidth.value;

  const svg = `
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="1" height="${height}" fill="#cbd5e1" />
    <rect x="${halfWidth}" y="0" width="1" height="4" fill="#cbd5e1" />
</svg>
    `
    .replace(/\n/g, '')
    .trim();

  return {
    width: `${gridWidth.value}px`,
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    backgroundSize: `${width}px ${height}px`,
  };
});

const formatTime = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

const hourLabels = computed(() => {
  const hours = [];
  for (let h = START_HOUR; h <= END_HOUR; h++) {
    const slotIndex = (h * 60 - startMinutes) / SLOT_MINUTES;
    hours.push({
      hour: h,
      label: `${h}h`,
      position: slotIndex * slotWidth.value,
    });
  }
  return hours;
});

const isBlockedSlot = (day: string, time: string): boolean => {
  const [hours, minutes] = time.split(':').map(Number);
  const timeInMinutes = hours * 60 + minutes;

  if (day === 'Samedi') {
    return timeInMinutes >= SATURDAY_CLOSING_MINUTES;
  } else {
    return timeInMinutes >= 19 * 60 + 30;
  }
};

const extractResourceCode = (teachingTitle: string): string => {
  if (!teachingTitle) return 'N/A';

  if (teachingTitle.includes('|')) {
    return teachingTitle.split('|')[0].trim();
  }

  const match = teachingTitle.match(/^(SAÉ?\s*\d+\.\d+[A-Z]?|[RS]\d+\.\d+[A-Z]?)/i);
  if (match) {
    return match[1].trim();
  }

  return (
    teachingTitle
      .substring(0, 10)
      .replace(/[\s|\-:]+$/, '')
      .trim() || 'N/A'
  );
};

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

const leafGroupRows = computed(() => {
  if (!props.groupRows || props.groupRows.length === 0) return [];
  const leaves = props.groupRows.filter((r) => {
    if (r.type === 'subgroup') return true;
    if (r.type === 'group') {
      const hasSubgroups = props.groupRows!.some(
        (child) => child.type === 'subgroup' && child.name.startsWith(r.name),
      );
      return !hasSubgroups;
    }
    return false;
  });
  if (leaves.length === 0) {
    leaves.push(...props.groupRows.filter((r) => r.type === 'group'));
  }
  return leaves;
});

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
        ? formatTime(
            parseInt(event.start_time.split(':')[0]) * 60 +
              parseInt(event.start_time.split(':')[1]) +
              event.duration,
          )
        : 'N/A';
      const professorNames = event.is_autonomous
        ? '/'
        : event.teachers.map((t) => t.user.acronym).join(', ');
      const teachingTitle = event.teaching?.title || 'N/A';
      const courseType = event.type || 'CM';
      const resourceCode = extractResourceCode(teachingTitle);
      const isEvaluation = Boolean(event.is_evaluation);
      const tiersTempsMarkerLeft = isEvaluation
        ? (event.duration / SLOT_MINUTES) * slotWidth.value
        : null;
      const tiersTempsEndTime = isEvaluation
        ? formatTime(parseTimeToMinutes(startTimeStr) + dureeTiersTemps(event.duration))
        : null;

      // Un cours sur plusieurs salles s'affiche en une partie par salle, l'une sous l'autre
      // (roomParts.ts)
      roomParts(event.rooms, event.salle || 'N/A').forEach((part, partIndex) => {
        displayEvents.push({
          key: `${keyPrefix}-${event.id}-${startTimeStr}-${index}-${partIndex}`,
          event,
          style: computeEventStyle(
            event,
            eventData.lane,
            eventData.totalLanes,
            false,
            totalVerticalLanes,
            part,
          ),
          startTime: startTimeStr,
          endTime,
          tiersTempsMarkerLeft,
          tiersTempsEndTime,
          professorNames,
          resourceCode,
          courseType,
          courseSummary: formatCourseSummary(teachingTitle, professorNames, part.roomLabel),
        });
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
      events: eventsWithLanes.flatMap((eventData, index) => {
        const startTime = eventData.event.start_time
          ? eventData.event.start_time.substring(0, 5)
          : 'N/A';
        const endTime = eventData.event.start_time
          ? formatTime(
              parseInt(eventData.event.start_time.split(':')[0]) * 60 +
                parseInt(eventData.event.start_time.split(':')[1]) +
                eventData.event.duration,
            )
          : 'N/A';
        const professorNames = eventData.event.is_autonomous
          ? '/'
          : eventData.event.teachers.map((t) => t.user.acronym).join(', ');
        const teachingTitle = eventData.event.teaching?.title || 'N/A';
        const courseType = eventData.event.type || 'CM';
        const resourceCode = extractResourceCode(teachingTitle);
        const isEvaluation = Boolean(eventData.event.is_evaluation);
        const tiersTempsMarkerLeft = isEvaluation
          ? (eventData.event.duration / SLOT_MINUTES) * slotWidth.value
          : null;
        const tiersTempsEndTime = isEvaluation
          ? formatTime(parseTimeToMinutes(startTime) + dureeTiersTemps(eventData.event.duration))
          : null;

        return roomParts(eventData.event.rooms, eventData.event.salle || 'N/A').map(
          (part, partIndex) => ({
            key: `${dayIndex}-${eventData.event.id}-${startTime}-${index}-${partIndex}`,
            event: eventData.event,
            style: computeEventStyle(
              eventData.event,
              eventData.lane,
              eventData.totalLanes,
              false,
              1,
              part,
            ),
            startTime,
            endTime,
            tiersTempsMarkerLeft,
            tiersTempsEndTime,
            professorNames,
            resourceCode,
            courseType,
            courseSummary: formatCourseSummary(teachingTitle, professorNames, part.roomLabel),
          }),
        );
      }),
    };
  });
});

function parseTimeToMinutes(time: string | undefined): number {
  if (!time) return 0;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function eventsOverlap(event1: EdtEvent, event2: EdtEvent): boolean {
  const start1 = parseTimeToMinutes(event1.debut);
  const end1 = parseTimeToMinutes(event1.fin);
  const start2 = parseTimeToMinutes(event2.debut);
  const end2 = parseTimeToMinutes(event2.fin);

  return start1 < end2 && start2 < end1;
}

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
  part: Pick<RoomPart, 'offset' | 'size'> = { offset: 0, size: 1 },
) {
  const eventStart = event.start_time ? parseTimeToMinutes(event.start_time) : 0;
  // Une évaluation occupe la grille jusqu'à la fin du tiers temps, pas seulement sa durée
  // normale : le repère et le texte à l'intérieur du bloc montrent les deux.
  const duree = dureeReservee(event.duration, Boolean(event.is_evaluation));
  const eventEnd = Math.max(eventStart + SLOT_MINUTES, eventStart + duree);

  const boundedStart = Math.max(eventStart, startMinutes);
  const boundedEnd = Math.min(eventEnd, endMinutes);

  const startOffset = Math.max(boundedStart - startMinutes, 0);
  const left = (startOffset / SLOT_MINUTES) * slotWidth.value + 3;

  const duration = Math.max(boundedEnd - boundedStart, SLOT_MINUTES);
  const width = (duration / SLOT_MINUTES) * slotWidth.value - 6;

  let type = event.type || 'CM';
  if (
    event.teaching?.title?.toUpperCase().startsWith('SAE') ||
    event.teaching?.title?.toUpperCase().includes('SAÉ')
  ) {
    type = 'SAE';
  }
  let background = typeColors.value[type] ?? '#E5E7EB';
  if (event.is_evaluation) {
    background = themeColors.course.evaluation;
  }

  // La place du cours dans la ligne, puis celle de sa partie quand il occupe plusieurs salles
  const laneHeight = totalVerticalLanes > 0 ? 100 / totalVerticalLanes : 100;
  const topPosition = verticalLane * laneHeight + part.offset * verticalSpan * laneHeight;
  const heightSpan = verticalSpan * laneHeight * part.size;

  return {
    left: `${left}px`,
    width: `${Math.max(width, 2)}px`,
    top: `calc(${topPosition}% + 2px)`,
    height: `calc(${heightSpan}% - 4px)`,
    backgroundColor: background,
    borderColor: shadeColor(background, -18),
  };
}

/** Créneau possible seulement en passant outre une règle, après confirmation. */
const isSlotForceable = (day: string, time: string): boolean =>
  !isSlotAvailable(day, time) && forceableMap.value[DAYS.indexOf(day)]?.[time] === true;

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
const getZones = (day: string, matches: (day: string, time: string) => boolean) => {
  if (!activeDraggedEvent.value) return [];
  return matchingRanges(DAYS.indexOf(day), (time) => matches(day, time)).map((range) => ({
    left: `${((range.start - startMinutes) / SLOT_MINUTES) * slotWidth.value}px`,
    width: `${((range.end - range.start) / SLOT_MINUTES) * slotWidth.value}px`,
    ...draggedZoneVerticalStyle.value,
  }));
};

const ghostStyle = computed(() => {
  if (!hoveredSlot.value || !activeDraggedEvent.value) return null;

  const start = parseTimeToMinutes(hoveredSlot.value.time);
  const duration = activeDraggedEvent.value.duration;
  const end = start + duration;

  const boundedStart = Math.max(start, startMinutes);
  const boundedEnd = Math.min(end, endMinutes);

  const startOffset = Math.max(boundedStart - startMinutes, 0);
  const durationMinutes = Math.max(boundedEnd - boundedStart, SLOT_MINUTES);

  const left = (startOffset / SLOT_MINUTES) * slotWidth.value;
  const width = (durationMinutes / SLOT_MINUTES) * slotWidth.value;

  const isAvailable = isSlotAvailable(hoveredSlot.value.day, hoveredSlot.value.time);

  return {
    left: `${left}px`,
    width: `${width}px`,
    ...draggedZoneVerticalStyle.value,
    zIndex: 50,
    backgroundColor: isAvailable ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
    borderColor: isAvailable ? 'rgba(34, 197, 94, 0.8)' : 'rgba(239, 68, 68, 0.8)',
  };
});

function shadeColor(color: string, percent: number) {
  const num = parseInt(color.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const r = (num >> 16) + amt;
  const g = ((num >> 8) & 0x00ff) + amt;
  const b = (num & 0x0000ff) + amt;

  return `#${(
    0x1000000 +
    (r < 255 ? (r < 0 ? 0 : r) : 255) * 0x10000 +
    (g < 255 ? (g < 0 ? 0 : g) : 255) * 0x100 +
    (b < 255 ? (b < 0 ? 0 : b) : 255)
  )
    .toString(16)
    .slice(1)}`;
}

const hasEvents = computed(() => props.events.length > 0);
</script>

<template>
  <div>
    <div
      v-if="hasEvents"
      class="horizontal-timetable-wrapper"
      :class="{ 'is-exporting': isExporting, 'is-compact': isCompactView }"
      :style="{
        '--day-row-min-height': `${dayRowHeight(sizes, leafGroupRows.length)}px`,
      }"
    >
      <div class="horizontal-grid">
        <div class="horizontal-header">
          <div class="horizontal-header__day-label"></div>
          <div
            v-if="groupRows && groupRows.length > 0"
            class="horizontal-header__groups-sidebar"
          ></div>
          <div class="horizontal-header__timeline" :style="{ width: `${gridWidth}px` }">
            <div
              v-for="hour in hourLabels"
              :key="hour.hour"
              class="horizontal-hour-label"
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
            <div
              v-if="leafGroupRows && leafGroupRows.length > 0"
              class="horizontal-row__groups-sidebar"
            >
              <div
                v-for="leaf in leafGroupRows"
                :key="leaf.id"
                class="horizontal-row__group-item horizontal-row__group-item--subgroup"
              >
                {{ leaf.name }}
              </div>
            </div>
            <div
              class="horizontal-row__lanes"
              :style="gridBackgroundStyle"
              @dragover="onDragOverRow($event, row)"
              @dragleave="onDragLeaveRow"
              @drop="onDropRow($event, row)"
            >
              <div
                v-if="row.day === 'Samedi'"
                class="horizontal-blocked-zone"
                :class="{ 'is-exporting': isExporting }"
                :style="{
                  left: `${((SATURDAY_CLOSING_MINUTES - startMinutes) / SLOT_MINUTES) * slotWidth}px`,
                  width: `${((endMinutes - SATURDAY_CLOSING_MINUTES) / SLOT_MINUTES) * slotWidth}px`,
                }"
              />
              <div
                v-else
                class="horizontal-blocked-zone"
                :class="{ 'is-exporting': isExporting }"
                :style="{
                  left: `${((19 * 60 + 30 - startMinutes) / SLOT_MINUTES) * slotWidth}px`,
                  width: `${((endMinutes - (19 * 60 + 30)) / SLOT_MINUTES) * slotWidth}px`,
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
                <div class="text-xs font-bold opacity-50 p-1 truncate">
                  {{ activeDraggedEvent.code }}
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
                  <!-- Une seule ligne : la carte d'un sous-groupe ne fait que 23 px de haut, trop peu
                       pour mettre le tiers temps en dessous. -->
                  <p
                    class="horizontal-event__summary"
                    :class="{ truncate: !isExporting }"
                    :title="
                      item.tiersTempsEndTime
                        ? `${item.courseSummary} · Tiers temps jusqu'à ${item.tiersTempsEndTime}`
                        : undefined
                    "
                  >
                    {{ item.courseSummary
                    }}<span v-if="item.tiersTempsEndTime" class="horizontal-event__tiers-temps">
                      · Tiers temps jusqu'à {{ item.tiersTempsEndTime }}</span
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
  border-bottom: 2px solid #94a3b8;
}

.horizontal-header__day-label {
  width: 85px;
  flex-shrink: 0;
  border-right: 2px solid #94a3b8;
}

.horizontal-header__groups-sidebar {
  width: 100px;
  flex-shrink: 0;
  border-right: 1px solid #cbd5e1;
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
  border-bottom: 1px solid #e5e7eb;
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
  border-right: 2px solid #94a3b8;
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
  border-right: 1px solid #cbd5e1;
  display: flex;
  flex-direction: column;
  background-color: #f8fafc;
}

.horizontal-row__group-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 600;
  color: #0f172a;
  border-bottom: 1px solid #e5e7eb;
  padding: 0.25rem;
  text-align: center;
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

.horizontal-row__group-item:last-child {
  border-bottom: none;
}

.horizontal-row__group-item--promotion {
  display: none;
}

.horizontal-row__group-item--group {
  background-color: #e0e7ff;
  color: #3730a3;
}

.horizontal-row__group-item--subgroup {
  background-color: #fef3c7;
  color: #78350f;
}

.horizontal-row__lanes {
  position: relative;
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

.horizontal-ghost-event {
  position: absolute;
  background-color: rgba(59, 130, 246, 0.12);
  border: 1px dashed rgba(59, 130, 246, 0.4);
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
