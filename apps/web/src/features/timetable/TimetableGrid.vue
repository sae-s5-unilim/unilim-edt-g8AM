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
import type { EdtEvent, EventDropPayload, EventHoverSource, GroupRow } from '@/types/models/edt';
import { refusalMessage } from './placementRefusal';
import { matchingRanges } from './slotZones';
import { teacherFullNames } from './teacherNames';
import { displaySizes } from './displaySizes';
import { buildGridTemplateColumns } from './gridColumns';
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

const props = defineProps<{
  events: EdtEvent[];
  highlightedGroup?: string | null;
  title?: string;
  isEditMode?: boolean;
  externalDraggedEvent?: EdtEvent | null;
  groupRows?: GroupRow[];
  emptyMessage?: string | null;
  /** Vue compacte : créneaux plus serrés pour voir la semaine d'un coup d'œil. */
  compact?: boolean;
}>();

const slotHeight = computed(() => displaySizes(props.compact ?? false).slotHeight);

const emit = defineEmits<{
  (e: 'event-drop', payload: EventDropPayload): void;
  (e: 'refresh'): void;
  (e: 'placement-refused', message: string): void;
}>();

const calendarStore = useCalendarStore();

const openEditPopup = (event: EdtEvent) => {
  if (!props.isEditMode) return;

  // Mapping logic
  const content: CalendarContent & { start?: string; day?: number } = {
    id: event.id,
    hours: Number(event.duration) / 60,
    type: toSlotType(event.type),
    isNeutralized: Boolean(event.is_neutralized),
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
const hoveredSlot = ref<{ day: string; time: string } | null>(null);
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

const onDragLeaveColumn = (e: DragEvent) => {
  const relatedTarget = e.relatedTarget as HTMLElement;
  const currentTarget = e.currentTarget as HTMLElement;

  if (currentTarget.contains(relatedTarget)) return;

  hoveredSlot.value = null;
};

const onDropColumn = (e: DragEvent, day: string) => {
  if (!props.isEditMode) return;

  e.stopPropagation();

  const data = e.dataTransfer?.getData('application/json');
  if (!data) return;

  const event = JSON.parse(data) as EdtEvent;

  let time = hoveredSlot.value?.day === day ? hoveredSlot.value.time : null;

  if (!time) {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const relativeY = e.clientY - rect.top;
    const slotIndex = Math.floor(relativeY / slotHeight.value);
    const clampedIndex = Math.max(0, Math.min(slotIndex, totalSlots - 1));
    const minutes = startMinutes + clampedIndex * SLOT_MINUTES;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  }

  const closed = isBlockedSlot(day, time);
  if (closed || !canDropOnSlot(day, time)) {
    hoveredSlot.value = null;
    draggedEvent.value = null;
    emit(
      'placement-refused',
      refusalMessage({
        day,
        time,
        closed,
        reason: reasonsMap.value[DAYS.indexOf(day)]?.[time],
        unknown: isLoadingAvailability.value || Object.keys(availabilityMap.value).length === 0,
      }),
    );
    return;
  }

  hoveredSlot.value = null;
  draggedEvent.value = null;
  emit('event-drop', { event, day, time });
};

const startMinutes = START_HOUR * 60;
const endMinutes = END_HOUR * 60;
const totalSlots = Math.ceil((endMinutes - startMinutes) / SLOT_MINUTES);
const gridHeight = computed(() => totalSlots * slotHeight.value);

const formatTime = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

const timeSlots = computed(() =>
  Array.from({ length: totalSlots }, (_, index) => {
    const minutes = startMinutes + index * SLOT_MINUTES;
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
    return {
      index,
      label: timeStr,
      isHour: minute === 0,
    };
  }),
);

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

const dayColumns = computed(() => {
  const jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

  return DAYS.map((day) => {
    const dayIndex = jours.indexOf(day);
    const dayEvents = props.events
      .filter((event) => event.day_id === dayIndex)
      .sort((a, b) => {
        const startA = a.start_time
          ? parseInt(a.start_time.split(':')[0]) * 60 + parseInt(a.start_time.split(':')[1])
          : 0;
        const startB = b.start_time
          ? parseInt(b.start_time.split(':')[0]) * 60 + parseInt(b.start_time.split(':')[1])
          : 0;
        return startA - startB;
      });

    const eventsWithColumns = calculateEventColumns(dayEvents);
    // Le plus grand nombre de cours en parallèle ce jour-là : c'est lui qui dicte la largeur.
    const lanes = eventsWithColumns.reduce((most, data) => Math.max(most, data.totalColumns), 1);

    return {
      day,
      lanes,
      // Un cours sur plusieurs salles s'affiche en une partie par salle, côte à côte (roomParts.ts)
      events: eventsWithColumns.flatMap((eventData, index) => {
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
        const groupLabel =
          eventData.event.cible && eventData.event.cible.length > 0
            ? eventData.event.cible.join(', ')
            : '';
        const courseType = eventData.event.type || 'CM';
        const isShortEvent = eventData.event.duration <= 60;
        const teachingTitle = eventData.event.teaching?.title || 'N/A';
        const resourceCode = extractResourceCode(teachingTitle);
        // Une évaluation occupe le créneau jusqu'à la fin du tiers temps : un repère en
        // pointillés marque, dans le bloc, la fin de la durée normale (startTime/endTime), et le
        // texte donne l'heure de fin exacte du tiers temps.
        const isEvaluation = Boolean(eventData.event.is_evaluation);
        const tiersTempsMarkerTop = isEvaluation
          ? (eventData.event.duration / SLOT_MINUTES) * slotHeight.value
          : null;
        const tiersTempsEndTime =
          isEvaluation && eventData.event.start_time
            ? formatTime(parseTimeToMinutes(startTime) + dureeTiersTemps(eventData.event.duration))
            : null;

        return roomParts(eventData.event.rooms, eventData.event.salle ?? 'N/A').map(
          (part, partIndex) => ({
            key: `${day}-${eventData.event.id}-${startTime}-${index}-${partIndex}`,
            event: eventData.event,
            style: computeEventStyle(
              eventData.event,
              eventData.column,
              eventData.span,
              eventData.totalColumns,
              part,
            ),
            startTime,
            endTime,
            tiersTempsMarkerTop,
            tiersTempsEndTime,
            roomLabel: part.roomLabel,
            professorNames,
            groupLabel,
            courseType,
            isShortEvent,
            resourceCode,
          }),
        );
      }),
    };
  });
});

/** Colonnes de la grille, toutes les journées à la même largeur (voir `gridColumns.ts`). */
const gridTemplateColumns = computed(() =>
  buildGridTemplateColumns(
    dayColumns.value.map((column) => column.lanes),
    props.compact ?? false,
  ),
);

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

function calculateEventColumns(
  events: EdtEvent[],
): Array<{ event: EdtEvent; column: number; span: number; totalColumns: number }> {
  if (events.length === 0) return [];

  if (props.groupRows && props.groupRows.length > 0) {
    const promoRow = props.groupRows.find((r) => r.type === 'promotion');

    // Trouver toutes les feuilles (groupes sans sous-groupes, ou sous-groupes)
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

    if (leaves.length > 0) {
      return events.map((event) => {
        let column = 0;
        let span = 1;
        const totalColumns = leaves.length;

        if (promoRow && (event.cible ?? []).includes(promoRow.name)) {
          span = totalColumns;
        } else if (event.type === 'CM') {
          span = totalColumns;
        } else {
          let firstMatchIndex = -1;
          let matchCount = 0;
          for (let i = 0; i < leaves.length; i++) {
            const leaf = leaves[i];
            const isMatch = (event.cible ?? []).some(
              (c) => leaf.name === c || leaf.name.startsWith(c),
            );
            if (isMatch) {
              if (firstMatchIndex === -1) firstMatchIndex = i;
              matchCount++;
            }
          }

          if (firstMatchIndex !== -1) {
            column = firstMatchIndex;
            span = matchCount;
          }
        }

        return { event, column, span, totalColumns };
      });
    }
  }

  // Fallback (logic originale de chevauchement)
  const groups: Array<{
    events: EdtEvent[];
    columns: Map<EdtEvent, number>;
    totalColumns: number;
  }> = [];

  events.forEach((event) => {
    const overlappingGroups = groups.filter((group) =>
      group.events.some((e) => eventsOverlap(e, event)),
    );

    if (overlappingGroups.length === 0) {
      const newGroup = {
        events: [event],
        columns: new Map([[event, 0]]),
        totalColumns: 1,
      };
      groups.push(newGroup);
    } else if (overlappingGroups.length === 1) {
      const group = overlappingGroups[0];
      group.events.push(event);

      const usedColumns = new Set<number>();
      group.events.forEach((e) => {
        if (eventsOverlap(e, event) && e !== event) {
          const col = group.columns.get(e);
          if (col !== undefined) usedColumns.add(col);
        }
      });

      let column = 0;
      while (usedColumns.has(column)) {
        column++;
      }

      group.columns.set(event, column);
      group.totalColumns = Math.max(group.totalColumns, column + 1);
    } else {
      const mergedGroup = {
        events: [event],
        columns: new Map<EdtEvent, number>([[event, 0]]),
        totalColumns: 1,
      };

      overlappingGroups.forEach((group) => {
        group.events.forEach((e) => {
          if (!mergedGroup.events.includes(e)) {
            mergedGroup.events.push(e);
            const col = group.columns.get(e) ?? 0;
            mergedGroup.columns.set(e, col);
            mergedGroup.totalColumns = Math.max(mergedGroup.totalColumns, col + 1);
          }
        });
        const index = groups.indexOf(group);
        if (index > -1) groups.splice(index, 1);
      });

      mergedGroup.events.sort((a, b) => parseTimeToMinutes(a.debut) - parseTimeToMinutes(b.debut));
      mergedGroup.columns.clear();
      mergedGroup.totalColumns = 1;

      mergedGroup.events.forEach((e) => {
        const usedColumns = new Set<number>();
        mergedGroup.events.forEach((other) => {
          if (eventsOverlap(e, other) && other !== e && mergedGroup.columns.has(other)) {
            const col = mergedGroup.columns.get(other);
            if (col !== undefined) usedColumns.add(col);
          }
        });

        let column = 0;
        while (usedColumns.has(column)) {
          column++;
        }

        mergedGroup.columns.set(e, column);
        mergedGroup.totalColumns = Math.max(mergedGroup.totalColumns, column + 1);
      });

      groups.push(mergedGroup);
    }
  });

  return events.map((event) => {
    const group = groups.find((g) => g.events.includes(event));
    return {
      event,
      column: group?.columns.get(event) ?? 0,
      span: 1,
      totalColumns: group?.totalColumns ?? 1,
    };
  });
}

function computeEventStyle(
  event: EdtEvent,
  column: number = 0,
  span: number = 1,
  totalColumns: number = 1,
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
  const endOffset = Math.max(boundedEnd - startMinutes, SLOT_MINUTES);

  const top =
    (startOffset / SLOT_MINUTES) * slotHeight.value + (startOffset % SLOT_MINUTES === 0 ? 1 : 0);
  const height = Math.max((endOffset - startOffset) / SLOT_MINUTES, 1) * slotHeight.value - 4;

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

  // La place du cours, puis celle de sa partie quand il occupe plusieurs salles
  const columnWidth = 100 / totalColumns;
  const leftPosition = column * columnWidth + part.offset * columnWidth * span;
  const width = columnWidth * span * part.size;

  return {
    top: `${top}px`,
    height: `${Math.max(height, slotHeight.value * 1.2)}px`,
    backgroundColor: background,
    borderColor: shadeColor(background, -18),
    left: `${leftPosition}%`,
    width: `calc(${width}% - 6px)`,
  };
}

const ghostStyle = computed(() => {
  if (!hoveredSlot.value || !activeDraggedEvent.value) return null;

  const start = parseTimeToMinutes(hoveredSlot.value.time);
  const duration = activeDraggedEvent.value.duration;
  const end = start + duration;

  const boundedStart = Math.max(start, startMinutes);
  const boundedEnd = Math.min(end, endMinutes);

  const startOffset = Math.max(boundedStart - startMinutes, 0);
  const endOffset = Math.max(boundedEnd - startMinutes, SLOT_MINUTES);

  const top = (startOffset / SLOT_MINUTES) * slotHeight.value;
  const height = Math.max((endOffset - startOffset) / SLOT_MINUTES, 1) * slotHeight.value - 4;

  return {
    top: `${top}px`,
    height: `${height}px`,
    left: '0',
    width: '100%',
    zIndex: 50,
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

const onDragOverColumn = (e: DragEvent, day: string) => {
  if (!props.isEditMode) return;

  e.preventDefault();

  const target = e.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const relativeY = e.clientY - rect.top;

  const slotIndex = Math.floor(relativeY / slotHeight.value);
  const clampedIndex = Math.max(0, Math.min(slotIndex, totalSlots - 1));

  const minutes = startMinutes + clampedIndex * SLOT_MINUTES;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;

  if (!canDropOnSlot(day, time)) {
    hoveredSlot.value = null;
    return;
  }

  hoveredSlot.value = { day, time };
};

/** Créneau possible seulement en passant outre une règle, après confirmation. */
const isSlotForceable = (day: string, time: string): boolean =>
  !isSlotAvailable(day, time) && forceableMap.value[DAYS.indexOf(day)]?.[time] === true;

/** Zones du jour où chaque créneau vérifie `matches`, en position dans la colonne. */
const getZones = (day: string, matches: (day: string, time: string) => boolean) => {
  if (!activeDraggedEvent.value) return [];
  return matchingRanges(DAYS.indexOf(day), (time) => matches(day, time)).map((range) => ({
    top: ((range.start - startMinutes) / SLOT_MINUTES) * slotHeight.value,
    height: ((range.end - range.start) / SLOT_MINUTES) * slotHeight.value,
  }));
};
</script>

<template>
  <div>
    <div v-if="hasEvents" class="timetable-wrapper">
      <div class="timetable-header" :style="{ gridTemplateColumns }">
        <div class="timetable-header__time-cell" />
        <div v-for="day in DAYS" :key="day" class="timetable-header__day-cell">
          {{ day }}
        </div>
      </div>
      <div class="timetable-body" :style="{ height: `${gridHeight}px`, gridTemplateColumns }">
        <div class="timetable-time-axis">
          <div
            v-for="slot in timeSlots"
            :key="slot.index"
            class="timetable-time-slot"
            :class="{ 'timetable-time-slot--hour': slot.isHour }"
            :style="{ height: `${slotHeight}px` }"
          >
            <span v-if="slot.isHour">{{ slot.label }}</span>
          </div>
        </div>
        <div
          v-for="column in dayColumns"
          :key="column.day"
          class="timetable-day-column"
          :style="{
            backgroundSize: `100% ${slotHeight}px`,
          }"
          @dragover="onDragOverColumn($event, column.day)"
          @dragleave="onDragLeaveColumn"
          @drop="onDropColumn($event, column.day)"
        >
          <div
            v-if="column.day === 'Samedi'"
            class="timetable-blocked-zone"
            :style="{
              top: `${((SATURDAY_CLOSING_MINUTES - startMinutes) / SLOT_MINUTES) * slotHeight}px`,
              height: `${((endMinutes - SATURDAY_CLOSING_MINUTES) / SLOT_MINUTES) * slotHeight}px`,
            }"
          />
          <div
            v-else
            class="timetable-blocked-zone"
            :style="{
              top: `${((19 * 60 + 30 - startMinutes) / SLOT_MINUTES) * slotHeight}px`,
              height: `${((endMinutes - (19 * 60 + 30)) / SLOT_MINUTES) * slotHeight}px`,
            }"
          />

          <template v-if="activeDraggedEvent">
            <div
              v-for="(zone, i) in getZones(column.day, isSlotAvailable)"
              :key="`available-${column.day}-${i}`"
              class="timetable-available-zone"
              :style="{
                top: `${zone.top}px`,
                height: `${zone.height}px`,
              }"
            />
            <div
              v-for="(zone, i) in getZones(column.day, isSlotForceable)"
              :key="`forceable-${column.day}-${i}`"
              class="timetable-forceable-zone"
              :style="{
                top: `${zone.top}px`,
                height: `${zone.height}px`,
              }"
            />
          </template>

          <div
            v-if="hoveredSlot?.day === column.day && activeDraggedEvent && ghostStyle"
            class="timetable-ghost-event"
            :style="ghostStyle"
          >
            <div class="text-xs font-bold opacity-50 p-1">
              {{ activeDraggedEvent.code }}
            </div>
          </div>

          <div
            v-for="item in column.events"
            :key="item.key"
            class="timetable-event transition-all group"
            :class="{
              'cursor-move hover:opacity-90 hover:ring-2 hover:ring-amber-400 hover:ring-offset-1 hover:z-10':
                isEditMode,
              'timetable-event--short': item.isShortEvent || compact,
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
            <!-- Edit Button -->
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
              v-if="item.tiersTempsMarkerTop !== null"
              class="timetable-event__tiers-temps-marker"
              :style="{ top: `${item.tiersTempsMarkerTop}px` }"
            />

            <template v-if="item.isShortEvent || compact">
              <p class="timetable-event__title">
                {{ item.resourceCode }}
              </p>
              <p class="timetable-event__compact">
                <span v-if="item.groupLabel">{{ item.groupLabel }} · </span>{{ item.roomLabel }} ·
                {{ item.professorNames }}
              </p>
              <p v-if="item.tiersTempsEndTime" class="timetable-event__tiers-temps">
                Tiers temps jusqu'à {{ item.tiersTempsEndTime }}
              </p>
            </template>
            <template v-else>
              <p class="timetable-event__title">
                {{ item.resourceCode }}
              </p>
              <p class="timetable-event__info">
                <span v-if="item.groupLabel">{{ item.groupLabel }} · </span>{{ item.roomLabel }}
              </p>
              <p class="timetable-event__prof">{{ item.professorNames }}</p>
              <p v-if="item.tiersTempsEndTime" class="timetable-event__tiers-temps">
                Tiers temps jusqu'à {{ item.tiersTempsEndTime }}
              </p>
            </template>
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
      <p class="text-xs text-slate-600 mb-1">
        {{ hoveredEventInfo.event.type }} · {{ hoveredEventInfo.startTime }} -
        {{ hoveredEventInfo.endTime }}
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
.timetable-forceable-zone {
  position: absolute;
  left: 0;
  right: 0;
  background: rgba(245, 158, 11, 0.15);
  border: 3px dashed rgba(245, 158, 11, 0.7);
  border-radius: 0.5rem;
  pointer-events: none;
  z-index: 2;
}

.timetable-available-zone {
  position: absolute;
  left: 0;
  right: 0;
  background: rgba(34, 197, 94, 0.15); /* vert doux */
  border: 3px solid rgba(34, 197, 94, 0.6);
  border-radius: 0.5rem;
  pointer-events: none;
  z-index: 2;
}

.timetable-wrapper {
  padding: 0.75rem;
  overflow-x: auto;
  max-width: 100%;
}

@media (min-width: 640px) {
  .timetable-wrapper {
    padding: 1.5rem;
  }
}

.timetable-header {
  display: grid;
  grid-template-columns: 56px repeat(6, minmax(100px, 1fr));
  font-weight: 600;
  color: #1f2937;
  font-size: 0.875rem;
  min-width: 660px;
}

.timetable-header__time-cell {
  border-bottom: 1px solid #e5e7eb;
  border-top: 2px solid #94a3b8;
  border-left: 2px solid #94a3b8;
}

.timetable-header__day-cell {
  text-align: center;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid #e5e7eb;
  border-top: 2px solid #94a3b8;
}

.timetable-header__day-cell:last-of-type {
  border-right: 2px solid #94a3b8;
}

.timetable-body {
  display: grid;
  grid-template-columns: 56px repeat(6, minmax(100px, 1fr));
  position: relative;
  min-width: 660px;
}

.timetable-time-axis {
  position: relative;
  border-right: 1px solid #e5e7eb;
  border-left: 2px solid #94a3b8;
  border-bottom: 2px solid #94a3b8;
}

.timetable-time-slot {
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding-right: 0.75rem;
  font-size: 0.8rem;
  color: #64748b;
  border-bottom: 1px solid rgba(226, 232, 240, 0.7);
}

.timetable-time-slot--hour {
  color: #475569;
  font-weight: 500;
}

.timetable-time-axis__bottom-label {
  position: absolute;
  bottom: -0.75rem;
  right: 0.75rem;
  font-size: 0.75rem;
  color: #64748b;
}

.timetable-day-column {
  position: relative;
  border-bottom: 2px solid #94a3b8;
  background-image: linear-gradient(
    to bottom,
    rgba(226, 232, 240, 0.5) 1px,
    rgba(255, 255, 255, 0) 1px
  );
}

.timetable-day-column:last-of-type {
  border-right: 2px solid #94a3b8;
}

.timetable-blocked-zone {
  position: absolute;
  left: 0;
  right: 0;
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

.timetable-ghost-event {
  position: absolute;
  background-color: rgba(59, 130, 246, 0.15);
  border: 2px dashed rgba(59, 130, 246, 0.5);
  border-radius: 0.5rem;
  pointer-events: none;
  transition: all 0.1s ease;
}

.timetable-event {
  position: absolute;
  padding: 0.5rem;
  border: 1px solid transparent;
  border-radius: 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  color: #1f2937;
  backdrop-filter: blur(2px);
  overflow: hidden;
  word-break: break-word;
  white-space: normal;
  line-height: 1.15;
  pointer-events: auto;
  box-sizing: border-box;
  transition: all 0.2s ease;
}

.timetable-event:hover {
  opacity: 0.9;
  z-index: 10;
  transform: translateY(-1px);
}

.timetable-event--dragging {
  opacity: 0.5;
}

.timetable-event__title {
  font-weight: 700;
  font-size: 0.85rem;
  line-height: 1.1;
  word-wrap: break-word;
  overflow-wrap: break-word;
  max-height: 2.2em;
  overflow: hidden;
}

.timetable-event__info {
  font-size: 0.75rem;
  color: #0f172a;
  line-height: 1.2;
  word-wrap: break-word;
  overflow-wrap: break-word;
  max-height: 2.4em;
  overflow: hidden;
}

.timetable-event__prof {
  font-size: 0.75rem;
  color: #0f172a;
  font-weight: 500;
  line-height: 1.1;
}

.timetable-event__compact {
  font-size: 0.6875rem;
  color: #0f172a;
  line-height: 1.2;
  word-wrap: break-word;
  overflow-wrap: break-word;
  max-height: 2.4em;
  overflow: hidden;
}

.timetable-event--short {
  padding: 0.5rem;
}

.timetable-event--short .timetable-event__title {
  font-size: 0.8rem;
  margin-bottom: 2px;
}

/* Fin de la durée normale d'une évaluation : le bloc continue pour le tiers temps. */
.timetable-event__tiers-temps-marker {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 2px dashed rgba(31, 41, 55, 0.55);
  pointer-events: none;
}

.timetable-event__tiers-temps {
  font-size: 0.75rem;
  color: #0f172a;
  font-weight: 600;
  font-style: italic;
  line-height: 1.1;
}

@media (max-width: 768px) {
  .timetable-wrapper {
    padding: 1rem;
  }

  .timetable-header {
    grid-template-columns: 60px repeat(6, minmax(100px, 1fr));
    font-size: 0.85rem;
  }

  .timetable-body {
    grid-template-columns: 60px repeat(6, minmax(100px, 1fr));
  }

  .timetable-event {
    padding: 0.6rem;
    border-radius: 0.75rem;
  }

  .timetable-event__title {
    font-size: 0.8rem;
  }

  .timetable-event__info,
  .timetable-event__prof {
    font-size: 0.6875rem;
  }
}
</style>
