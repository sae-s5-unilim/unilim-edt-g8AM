<script setup lang="ts">
import { computed, ref, onMounted, watch } from "vue";
import { api } from "@/api/client";
import { getSlotTypes } from "@/services/displayService";
import type { EdtEvent } from "@/types/models/edt";
import { useCalendarStore } from "@/stores/calendar";
import { Pencil } from "lucide-vue-next";
import type { CalendarContent } from "@/types/models/calendars";

const DAYS: string[] = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
];

const START_HOUR = 8;
const END_HOUR = 20;
const SLOT_MINUTES = 30;
const SLOT_WIDTH = 60;

const HOURS_PER_DAY = END_HOUR - START_HOUR;
const SLOTS_PER_DAY = (HOURS_PER_DAY * 60) / SLOT_MINUTES;
const DAY_WIDTH = SLOTS_PER_DAY * SLOT_WIDTH;

interface SlotType {
    id: number;
    name: string;
    acronym: string;
    color: string;
    order: number;
}

const typeColors = ref<Record<string, string>>({});
const slotTypes = ref<SlotType[]>([]);

interface GroupRow {
    id: string;
    name: string;
    type: 'promotion' | 'group' | 'subgroup';
    promotionId?: number;
    groupId?: number;
    subgroupId?: number;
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
}>();

const calendarStore = useCalendarStore();

const emit = defineEmits<{
  (e: 'event-drop', payload: any): void;
  (e: 'refresh'): void;
}>();

const openEditPopup = (event: EdtEvent) => {
    if (!props.isEditMode) return;

    // Mapping logic
    const content: CalendarContent & { start?: string; day?: number } = {
        id: event.id,
        hours: Number(event.duration) / 60,
        type: event.type as any,
        isNeutralized: Boolean(event.is_neutralized), // convert number to boolean
        isEvaluation: Boolean(event.is_evaluation),
        teachers: event.teachers.map(t => ({ id: t.id, code: t.user?.acronym ?? t.code ?? '?' })),
        teacherCodes: event.teachers.map(t => t.user?.acronym ?? t.code ?? '?'),
        assigned_rooms: event.rooms.map(r => ({ id: r.id, name: r.name })),
        teacherIds: event.teachers.map(t => t.id),
        weekId: event.week_id,
        teachingId: event.teaching_id,
        start: event.start_time,
        day: event.day_id,
        timetableId: event.id
    };

    calendarStore.showEditCalendarPopup({
        slot: content,
        groupData: {
            id: 0,
            contents: [],
            promotionId: event.promotion_id,
            type: event.type as any
        },
        weekData: {
             id: event.week_id,
             week_number: 0,
             groups: []
        }
    });
};

const moveToWaitingZone = async (event: EdtEvent) => {
    if (!props.isEditMode) return;

    try {
        // Emploi du temps : axe « Calendrier et EDT » (l'API répond 501 pour l'instant).
        await api.patch(`/timetable-entries/${event.id}`, {
            dayIndex: null,
            startTime: null
        });
        emit('refresh');
    } catch (e) {
        console.error(e);
    }
}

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
            CM: "#FFFF0C",
            TD: "#FFBBB4",
            TP: "#B4FFFF",
            SAE: "#A0FFA0",
        };
    }
});

const draggedEvent = ref<EdtEvent | null>(null);
const hoveredSlot = ref<{ day: string; rowId: string; time: string } | null>(null);
const hoveredEventInfo = ref<{
    event: EdtEvent;
    style: any;
    startTime: string;
    endTime: string;
    professorNames: string;
} | null>(null);

const activeDraggedEvent = computed(() => draggedEvent.value || props.externalDraggedEvent || null);

const onEventMouseEnter = (e: MouseEvent, item: any) => {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    let top = rect.top - 8;
    let left = rect.left + (rect.width / 2);

    if (top < 100) {
        top = rect.bottom + 8;
    }

    hoveredEventInfo.value = {
        event: item.event,
        style: {
            top: `${top}px`,
            left: `${left}px`,
            transform: top < 100 ? 'translate(-50%, 0)' : 'translate(-50%, -100%)'
        },
        startTime: item.startTime,
        endTime: item.endTime,
        professorNames: item.professorNames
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
const isLoadingAvailability = ref(false);

watch(
    () => activeDraggedEvent.value,
    async (newEvent) => {
        if (newEvent && props.isEditMode) {
            isLoadingAvailability.value = true;
            try {
                const response = await api.get(`/weeks/${newEvent.week_id}/placement-options`, {
                    params: {
                        timetableId: newEvent.id
                    }
                });
                availabilityMap.value = response.data.availability;
            } catch (error) {
                console.error('Erreur lors du chargement des disponibilités:', error);
                availabilityMap.value = {};
            } finally {
                isLoadingAvailability.value = false;
            }
        } else {
            availabilityMap.value = {};
        }
    }
);

const isSlotAvailable = (day: string, time: string): boolean => {
    if (!activeDraggedEvent.value) return false;
    const dayIndex = DAYS.indexOf(day);
    return availabilityMap.value[dayIndex]?.[time] ?? false;
};

const onDragOverRow = (e: DragEvent, row: { day: string; rowId?: string }) => {
    if (!props.isEditMode) return;

    e.preventDefault();

    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const relativeX = e.clientX - rect.left;

    const slotIndex = Math.floor(relativeX / SLOT_WIDTH);
    const clampedIndex = Math.max(0, Math.min(slotIndex, totalSlots - 1));

    const minutes = startMinutes + (clampedIndex * SLOT_MINUTES);
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;

    if (isBlockedSlot(row.day, time) || !isSlotAvailable(row.day, time)) {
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

    const event = JSON.parse(data);

    const currentRowId = row.rowId ?? row.day;
    let time = hoveredSlot.value?.rowId === currentRowId ? hoveredSlot.value.time : null;

    if (!time) {
         const target = e.currentTarget as HTMLElement;
         const rect = target.getBoundingClientRect();
         const relativeX = e.clientX - rect.left;
         const slotIndex = Math.floor(relativeX / SLOT_WIDTH);
         const clampedIndex = Math.max(0, Math.min(slotIndex, totalSlots - 1));
         const minutes = startMinutes + (clampedIndex * SLOT_MINUTES);
         const h = Math.floor(minutes / 60);
         const m = minutes % 60;
         time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }

    if (isBlockedSlot(row.day, time)) {
        hoveredSlot.value = null;
        draggedEvent.value = null;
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
    return totalSlots * SLOT_WIDTH;
});

const gridBackgroundStyle = computed(() => {
    const width = SLOT_WIDTH * 2;
    const height = 12;
    const halfWidth = SLOT_WIDTH;


    const svg = `
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="1" height="${height}" fill="%23cbd5e1" />
    <rect x="${halfWidth}" y="0" width="1" height="4" fill="%23cbd5e1" />
</svg>
    `.replace(/\n/g, '').trim();

    return {
        width: `${gridWidth.value}px`,
        backgroundImage: `url('data:image/svg+xml;utf8,${svg}')`,
        backgroundSize: `${width}px ${height}px`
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
        const slotIndex = ((h * 60) - startMinutes) / SLOT_MINUTES;
        hours.push({
            hour: h,
            label: `${h}h`,
            position: slotIndex * SLOT_WIDTH,
        });
    }
    return hours;
});

const timeSlots = computed(() =>
    Array.from({ length: totalSlots }, (_, index) => {
        const minutes = startMinutes + index * SLOT_MINUTES;
        const hour = Math.floor(minutes / 60);
        const minute = minutes % 60;
        const timeStr = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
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
        return timeInMinutes >= 12 * 60;
    } else {
        return timeInMinutes >= 19 * 60 + 30;
    }
};

const extractResourceCode = (teachingTitle: string): string => {
    if (!teachingTitle) return "N/A";

    if (teachingTitle.includes('|')) {
        return teachingTitle.split('|')[0].trim();
    }

    const match = teachingTitle.match(/^(SAÉ?\s*\d+\.\d+[A-Z]?|[RS]\d+\.\d+[A-Z]?)/i);
    if (match) {
        return match[1].trim();
    }

    return teachingTitle.substring(0, 10).replace(/[\s|\-:]+$/, "").trim() || "N/A";
};

const formatCourseSummary = (teachingTitle: string, professorNames: string, roomName: string) => {
    const code = extractResourceCode(teachingTitle);
    const profs = professorNames?.trim() ? professorNames : "N/A";
    const room = roomName?.trim() ? roomName : "N/A";
    return `${code} - ${profs} - ${room}`;
};

const sortEventsByStart = (events: EdtEvent[]): EdtEvent[] => {
    return [...events].sort((a, b) => {
        const startA = a.start_time ? parseTimeToMinutes(a.start_time) : 0;
        const startB = b.start_time ? parseTimeToMinutes(b.start_time) : 0;
        return startA - startB;
    });
};

const getVerticalLaneForEvent = (event: EdtEvent, allGroupRows: GroupRow[]): { lane: number; totalLanes: number } => {
    if (!props.groupRows || props.groupRows.length === 0) {
        return { lane: 0, totalLanes: 1 };
    }

    const groupOnlyRows = allGroupRows.filter(r => r.type === 'group');
    const totalLanes = groupOnlyRows.length * 2;

    if (!event.group_id && !event.subgroup_id) {
        return { lane: 0, totalLanes: totalLanes };
    }

    if (event.subgroup_id) {
        const subgroupRow = allGroupRows.find(r => r.type === 'subgroup' && r.subgroupId === event.subgroup_id);
        if (subgroupRow) {
            const parentGroupName = subgroupRow.name?.match(/^([A-Z]\d+)/)?.[1];
            if (parentGroupName) {
                const groupIdx = groupOnlyRows.findIndex(r => r.name === parentGroupName);
                if (groupIdx >= 0) {
                    const isSubgroupA = subgroupRow.name?.endsWith('A');
                    const lane = groupIdx * 2 + (isSubgroupA ? 0 : 1);
                    return { lane, totalLanes: 1 };
                }
            }
        }
    }

    if (event.group_id) {
        const groupIdx = groupOnlyRows.findIndex(r => r.type === 'group' && r.groupId === event.group_id);
        if (groupIdx >= 0) {
            return { lane: groupIdx * 2, totalLanes: 2 };
        }
    }

    return { lane: 0, totalLanes: totalLanes };
};

const buildDisplayEvents = (
    events: EdtEvent[],
    allGroupRows: GroupRow[],
    keyPrefix: string,
) => {
    const displayEvents: any[] = [];
    const groupOnlyRows = allGroupRows.filter(r => r.type === 'group');
    const totalVerticalLanes = groupOnlyRows.length * 2;

    const timeGroups = new Map<string, EdtEvent[]>();
    events.forEach((event) => {
        const startTime = event.start_time ?? '00:00';
        if (!timeGroups.has(startTime)) {
            timeGroups.set(startTime, []);
        }
        timeGroups.get(startTime)!.push(event);
    });

    timeGroups.forEach((overlappingEvents, startTime) => {
        const sortedByLane = overlappingEvents.map(event => ({
            event,
            ...getVerticalLaneForEvent(event, allGroupRows),
        })).sort((a, b) => a.lane - b.lane);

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
            const professorNames = event.teachers.map((t) => t.user.acronym).join(', ');
            const teachingTitle = event.teaching?.title || 'N/A';
            const roomName = event.salle || 'N/A';
            const courseType = event.type || 'CM';
            const courseSummary = formatCourseSummary(teachingTitle, professorNames, roomName);
            const resourceCode = extractResourceCode(teachingTitle);

            displayEvents.push({
                key: `${keyPrefix}-${event.id}-${startTimeStr}-${index}`,
                event,
                style: computeEventStyle(event, eventData.lane, eventData.totalLanes, false, totalVerticalLanes),
                startTime: startTimeStr,
                endTime,
                professorNames,
                resourceCode,
                courseType,
                courseSummary,
            });
        });
    });

    return displayEvents;
};

const dayRows = computed(() => {
    if (props.groupRows && props.groupRows.length > 0) {
        const rows: any[] = [];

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
        const dayEvents = sortEventsByStart(
            props.events.filter((event) => event.day_id === dayIndex),
        );
        const eventsWithLanes = calculateEventLanes(dayEvents);

        return {
            day,
            dayIndex,
            rowId: `day-${dayIndex}`,
            rowLabel: 'Général',
            groupType: 'default',
            isFirstRowForDay: true,
            events: eventsWithLanes.map((eventData, index) => {
                const startTime = eventData.event.start_time ? eventData.event.start_time.substring(0, 5) : 'N/A';
                const endTime = eventData.event.start_time
                    ? formatTime(
                        parseInt(eventData.event.start_time.split(':')[0]) * 60 +
                        parseInt(eventData.event.start_time.split(':')[1]) +
                        eventData.event.duration,
                    )
                    : 'N/A';
                const professorNames = eventData.event.teachers.map((t) => t.user.acronym).join(', ');
                const teachingTitle = eventData.event.teaching?.title || 'N/A';
                const roomName = eventData.event.salle || 'N/A';
                const courseType = eventData.event.type || 'CM';
                const courseSummary = formatCourseSummary(teachingTitle, professorNames, roomName);
                const resourceCode = extractResourceCode(teachingTitle);

                return {
                    key: `${dayIndex}-${eventData.event.id}-${startTime}-${index}`,
                    event: eventData.event,
                    style: computeEventStyle(eventData.event, eventData.lane, eventData.totalLanes, false, 1),
                    startTime,
                    endTime,
                    professorNames,
                    resourceCode,
                    courseType,
                    courseSummary,
                };
            }),
        };
    });
});

function parseTimeToMinutes(time: string | undefined): number {
    if (!time) return 0;
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function eventsOverlap(event1: EdtEvent, event2: EdtEvent): boolean {
    const start1 = parseTimeToMinutes(event1.debut);
    const end1 = parseTimeToMinutes(event1.fin);
    const start2 = parseTimeToMinutes(event2.debut);
    const end2 = parseTimeToMinutes(event2.fin);

    return start1 < end2 && start2 < end1;
}

function calculateEventLanes(events: EdtEvent[]): Array<{ event: EdtEvent; lane: number; totalLanes: number }> {
    if (events.length === 0) return [];

    const groups: Array<{
        events: EdtEvent[];
        lanes: Map<EdtEvent, number>;
        totalLanes: number;
    }> = [];

    events.forEach((event) => {
        const overlappingGroups = groups.filter((group) =>
            group.events.some((e) => eventsOverlap(e, event))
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

function computeEventStyle(event: EdtEvent, verticalLane: number = 0, verticalSpan: number = 1, isGroupView: boolean = false, totalVerticalLanes: number = 1) {
    const eventStart = event.start_time ? parseTimeToMinutes(event.start_time) : 0;
    const eventEnd = Math.max(
        eventStart + SLOT_MINUTES,
        eventStart + event.duration,
    );

    const boundedStart = Math.max(eventStart, startMinutes);
    const boundedEnd = Math.min(eventEnd, endMinutes);

    const startOffset = Math.max(boundedStart - startMinutes, 0);
    const left = (startOffset / SLOT_MINUTES) * SLOT_WIDTH + 3;

    const duration = Math.max(boundedEnd - boundedStart, SLOT_MINUTES);
    const width = (duration / SLOT_MINUTES) * SLOT_WIDTH - 6;

    let type = event.type || 'CM';
    if (event.teaching?.title?.toUpperCase().startsWith('SAE') || event.teaching?.title?.toUpperCase().includes('SAÉ')) {
        type = 'SAE';
    }
    let background = typeColors.value[type] ?? "#E5E7EB";
    if (event.is_evaluation) {
        background = "#FF10F0"; // Fluo Pink for evaluations
    }

    const laneHeight = totalVerticalLanes > 0 ? (100 / totalVerticalLanes) : 100;
    const topPosition = (verticalLane * laneHeight);
    const heightSpan = verticalSpan * laneHeight;

    return {
        left: `${left}px`,
        width: `${Math.max(width, 2)}px`,
        top: `${topPosition}%`,
        height: `${heightSpan}%`,
        backgroundColor: background,
        borderColor: shadeColor(background, -18),
    };
}

const getAvailableZonesHorizontal = (day: string) => {
    if (!activeDraggedEvent.value) return [];

    const dayIndex = DAYS.indexOf(day);
    const zones: Array<{ left: number; width: number }> = [];
    let currentZone: { start: number; end: number } | null = null;

    for (let hour = START_HOUR; hour < END_HOUR; hour++) {
        for (let minute = 0; minute < 60; minute += SLOT_MINUTES) {
            if (dayIndex === 5 && hour >= 12) break;
            if (dayIndex < 5 && (hour >= 19 && minute >= 30)) break;

            const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
            const minutes = hour * 60 + minute;

            if (isSlotAvailable(day, time)) {
                if (!currentZone) {
                    currentZone = { start: minutes, end: minutes + SLOT_MINUTES };
                } else {
                    currentZone.end = minutes + SLOT_MINUTES;
                }
            } else if (currentZone) {
                zones.push({
                    left: ((currentZone.start - startMinutes) / SLOT_MINUTES) * SLOT_WIDTH,
                    width: ((currentZone.end - currentZone.start) / SLOT_MINUTES) * SLOT_WIDTH
                });
                currentZone = null;
            }
        }
    }

    if (currentZone) {
        zones.push({
            left: ((currentZone.start - startMinutes) / SLOT_MINUTES) * SLOT_WIDTH,
            width: ((currentZone.end - currentZone.start) / SLOT_MINUTES) * SLOT_WIDTH
        });
    }

    return zones;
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

    const left = (startOffset / SLOT_MINUTES) * SLOT_WIDTH;
    const width = (durationMinutes / SLOT_MINUTES) * SLOT_WIDTH;

    const isAvailable = isSlotAvailable(hoveredSlot.value.day, hoveredSlot.value.time);

    return {
        left: `${left}px`,
        width: `${width}px`,
        top: '0',
        height: '100%',
        zIndex: 50,
        backgroundColor: isAvailable ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
        borderColor: isAvailable ? 'rgba(34, 197, 94, 0.8)' : 'rgba(239, 68, 68, 0.8)'
    };
});

function shadeColor(color: string, percent: number) {
    const num = parseInt(color.replace("#", ""), 16);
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
            :class="{ 'is-exporting': isExporting }"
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
                    <div
                        v-for="row in dayRows"
                        :key="row.rowId"
                        class="horizontal-row"
                    >
                        <div class="horizontal-row__day-label">
                            <div class="horizontal-row__day-content">
                                <span class="horizontal-row__day-name">{{ row.day }}</span>
                            </div>
                        </div>
                        <div
                            v-if="groupRows && groupRows.length > 0"
                            class="horizontal-row__groups-sidebar"
                        >
                            <template v-for="groupRow in groupRows.filter(r => r.type === 'group')" :key="groupRow.id">
                                <div
                                    class="horizontal-row__group-item horizontal-row__group-item--subgroup"
                                >
                                    {{ groupRow.name }}A
                                </div>
                                <div
                                    class="horizontal-row__group-item horizontal-row__group-item--subgroup"
                                >
                                    {{ groupRow.name }}B
                                </div>
                            </template>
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
                                    left: `${((12 * 60) - startMinutes) / SLOT_MINUTES * SLOT_WIDTH}px`,
                                    width: `${((endMinutes - (12 * 60)) / SLOT_MINUTES * SLOT_WIDTH)}px`
                                }"
                            />
                            <div
                                v-else
                                class="horizontal-blocked-zone"
                                :class="{ 'is-exporting': isExporting }"
                                :style="{
                                    left: `${((19 * 60 + 30) - startMinutes) / SLOT_MINUTES * SLOT_WIDTH}px`,
                                    width: `${((endMinutes - (19 * 60 + 30)) / SLOT_MINUTES * SLOT_WIDTH)}px`
                                }"
                            />
                            <div
                                v-if="activeDraggedEvent"
                                v-for="(zone, i) in getAvailableZonesHorizontal(row.day)"
                                :key="`available-${row.day}-${i}`"
                                class="timetable-available-zone-horizontal"
                                :style="{
                                    left: `${zone.left}px`,
                                    width: `${zone.width}px`
                                }"
                            />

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
                                    'cursor-move hover:opacity-90 hover:ring-2 hover:ring-amber-400 hover:ring-offset-1 hover:z-10': isEditMode,
                                    'is-exporting': isExporting,
                                    'horizontal-event--compact': isExporting && item.hasMultipleLanes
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
                                    @click.stop="openEditPopup(item.event)"
                                    class="absolute top-1 right-1 p-1 bg-white/50 hover:bg-white/80 rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10"
                                    title="Modifier le créneau"
                                >
                                    <Pencil :size="12" class="text-gray-700" />
                                </button>
                                <div class="horizontal-event__content">
                                    <p
                                        class="horizontal-event__summary"
                                        :class="{ 'truncate': !isExporting }"
                                    >
                                        {{ item.courseSummary }}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div v-else class="p-8 text-center text-slate-500">
            Aucun créneau disponible pour la sélection actuelle.
        </div>

        <!-- Tooltip -->
        <div
            v-if="hoveredEventInfo"
            class="fixed z-50 p-3 bg-white rounded-lg shadow-xl border border-slate-200 pointer-events-none min-w-[200px]"
            :style="hoveredEventInfo.style"
        >
            <p class="font-bold text-sm mb-1 text-slate-900">{{ hoveredEventInfo.event.teaching?.title ?? 'Sans titre' }}</p>
            <p class="text-xs text-slate-600 mb-1">
                {{ hoveredEventInfo.event.teaching?.apogee_code || 'N/A' }} · {{ hoveredEventInfo.event.type }}
            </p>
            <p class="text-xs text-slate-600 mb-1">
                {{ hoveredEventInfo.startTime }} - {{ hoveredEventInfo.endTime }}
            </p>
            <p class="text-xs text-slate-800 mb-0.5 font-medium">{{ hoveredEventInfo.professorNames }}</p>
            <p class="text-xs text-slate-800 mb-0.5">{{ hoveredEventInfo.event.salle }}</p>
            <p
                v-if="hoveredEventInfo.event.cible && hoveredEventInfo.event.cible.length > 0"
                class="text-xs text-slate-500 italic mt-1"
            >
                {{ hoveredEventInfo.event.cible.join(", ") }}
            </p>
        </div>
    </div>
</template>

<style scoped>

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
    min-height: 110px;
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
    font-size: 0.6rem;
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
    font-size: 0.7rem;
    font-weight: 600;
    color: #0f172a;
    border-bottom: 1px solid #e5e7eb;
    padding: 0.25rem;
    text-align: center;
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
    font-size: 0.68rem;
    line-height: 1.2;
    color: #1f2937;
    cursor: pointer;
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
    font-size: 0.68rem;
    color: #0f172a;
    word-break: break-word;
    line-height: 1.3;
}

.horizontal-event--compact {
    padding: 2px 2px;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
}

.horizontal-event--compact .horizontal-event__summary {
    font-size: 0.66rem;
    flex-shrink: 0;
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
