<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from '@/ui/Icon.vue';
import {
  reservedMinutes,
  tiersTempsMarks,
  tiersTempsSummary,
} from '@/features/timetable/tiersTempsMarks';
import type { EdtEvent, EventDropPayload, GroupRow } from '@/types/models/edt';
import { teacherFullNames } from './teacherNames';
import { displaySizes } from './displaySizes';
import { buildGridTemplateColumns } from './gridColumns';
import {
  DAYS,
  END_MINUTES,
  SATURDAY_CLOSING_MINUTES,
  SLOT_MINUTES,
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
import { courseBackground, courseColorKey } from '@/composables/useCourseTypeColors';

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
  /** Semaine réalisée : un flocon rappelle que l'emploi du temps est gelé. */
  frozen?: boolean;
  /** Export PDF en cours : les repères de travail (report) ne sont pas imprimés. */
  isExporting?: boolean;
}>();

const wrapper = ref<HTMLElement | null>(null);
const gridSpace = useGridSpace(wrapper);
const slotHeight = computed(() => displaySizes(props.compact ?? false, gridSpace.value).slotHeight);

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
} = useTimetableGrid<{ day: string; time: string }>(props, emit);

const onDropColumn = (e: DragEvent, day: string) => {
  if (!props.isEditMode) return;

  e.stopPropagation();

  const data = e.dataTransfer?.getData('application/json');
  if (!data) return;

  const event = JSON.parse(data) as EdtEvent;
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  dropAt(event, day, pointerMinutesAt(e.clientY - rect.top, slotHeight.value));
};

const gridHeight = computed(() => TOTAL_SLOTS * slotHeight.value);

/** Une bande par groupe, en colonnes : le nom du groupe une fois, ses sous-groupes dessous. */
const bands = computed(() => groupBands(props.groupRows));
const bandLeaves = computed(() => bands.value.flatMap((band) => band.leaves));

/** Traits des heures, dessinés au-dessus des bandes de groupes. */
const hourLinesOverlayStyle = computed(() => hourLinesStyle(slotHeight.value, 'vertical'));

const timeSlots = computed(() =>
  Array.from({ length: TOTAL_SLOTS }, (_, index) => {
    const minutes = START_MINUTES + index * SLOT_MINUTES;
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

const dayColumns = computed(() => {
  const jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

  return DAYS.map((day) => {
    const dayIndex = jours.indexOf(day);
    const dayEvents = props.events
      .filter((event) => event.day_id === dayIndex)
      .sort((a, b) => parseTimeToMinutes(a.start_time) - parseTimeToMinutes(b.start_time));

    const eventsWithColumns = calculateEventColumns(dayEvents);
    // Le plus grand nombre de cours en parallèle ce jour-là : c'est lui qui dicte la largeur.
    const lanes = eventsWithColumns.reduce((most, data) => Math.max(most, data.totalColumns), 1);

    return {
      day,
      lanes,
      // Un cours sur plusieurs salles reste un seul bloc, pour tout son public, avec ses salles à la suite
      events: eventsWithColumns.map((eventData, index) => {
        const startTime = eventData.event.start_time
          ? eventData.event.start_time.substring(0, 5)
          : 'N/A';
        const endTime = eventData.event.start_time
          ? formatTime(parseTimeToMinutes(eventData.event.start_time) + eventData.event.duration)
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
        // Dans le bloc d'une évaluation, un repère en pointillés marque la fin pour les étudiants
        // sans tiers temps, et le texte donne l'heure de fin exacte du tiers temps (compris dans
        // la durée ou ajouté).
        const marks = tiersTempsMarks(eventData.event);
        const tiersTempsMarkerTop = marks
          ? (marks.withoutMinutes / SLOT_MINUTES) * slotHeight.value
          : null;
        const tiersTempsEndTime =
          marks && eventData.event.start_time
            ? formatTime(parseTimeToMinutes(startTime) + marks.withMinutes)
            : null;

        return {
          key: `${day}-${eventData.event.id}-${startTime}-${index}`,
          event: eventData.event,
          style: computeEventStyle(
            eventData.event,
            eventData.column,
            eventData.span,
            eventData.totalColumns,
          ),
          startTime,
          endTime,
          tiersTempsMarkerTop,
          tiersTempsEndTime,
          roomLabel: eventData.event.salle ?? 'N/A',
          professorNames,
          groupLabel,
          courseType,
          isShortEvent,
          resourceCode,
        };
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

function calculateEventColumns(
  events: EdtEvent[],
): Array<{ event: EdtEvent; column: number; span: number; totalColumns: number }> {
  if (events.length === 0) return [];

  if (props.groupRows && props.groupRows.length > 0) {
    const promoRow = props.groupRows.find((r) => r.type === 'promotion');

    // Une colonne par feuille : sous-groupe, ou groupe sans sous-groupe
    const leaves = leafRows(props.groupRows);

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
) {
  const eventStart = event.start_time ? parseTimeToMinutes(event.start_time) : 0;
  // Une évaluation au tiers temps ajouté occupe la grille jusqu'à la fin du tiers temps, pas
  // seulement sa durée : le repère et le texte à l'intérieur du bloc montrent les deux.
  const duree = reservedMinutes(event);
  const eventEnd = Math.max(eventStart + SLOT_MINUTES, eventStart + duree);

  const boundedStart = Math.max(eventStart, START_MINUTES);
  const boundedEnd = Math.min(eventEnd, END_MINUTES);

  const startOffset = Math.max(boundedStart - START_MINUTES, 0);
  const endOffset = Math.max(boundedEnd - START_MINUTES, SLOT_MINUTES);

  const top = (startOffset / SLOT_MINUTES) * slotHeight.value + 2;
  const height = Math.max((endOffset - startOffset) / SLOT_MINUTES, 1) * slotHeight.value - 4;

  const background = courseBackground(
    typeColors.value,
    courseColorKey(event.type, event.teaching?.title),
    Boolean(event.is_evaluation),
  );

  const columnWidth = 100 / totalColumns;
  const leftPosition = column * columnWidth;
  const width = columnWidth * span;

  return {
    top: `${top}px`,
    height: `${Math.max(height, slotHeight.value * 1.2)}px`,
    '--event-background': background,
    backgroundColor: background,
    borderColor: shadeColor(background, -18),
    // 3 px de chaque côté, comme 2 px en haut et en bas : le bloc est centré dans sa case.
    left: `calc(${leftPosition}% + 3px)`,
    width: `calc(${width}% - 6px)`,
  };
}

const ghostStyle = computed(() => {
  if (!hoveredSlot.value || !activeDraggedEvent.value) return null;

  const start = parseTimeToMinutes(hoveredSlot.value.time);
  const end = start + occupiedMinutes(activeDraggedEvent.value);

  const boundedStart = Math.max(start, START_MINUTES);
  const boundedEnd = Math.min(end, END_MINUTES);

  const startOffset = Math.max(boundedStart - START_MINUTES, 0);
  const endOffset = Math.max(boundedEnd - START_MINUTES, SLOT_MINUTES);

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

/** Où le cours tiré se poserait : « Mardi 17:30 – 19:30 ». */
const ghostLabel = computed(() => {
  if (!hoveredSlot.value || !activeDraggedEvent.value) return '';
  const start = parseTimeToMinutes(hoveredSlot.value.time);
  const end = formatTime(start + activeDraggedEvent.value.duration);
  return `${hoveredSlot.value.day} ${hoveredSlot.value.time} – ${end}`;
});

const onDragOverColumn = (e: DragEvent, day: string) => {
  if (!props.isEditMode) return;

  e.preventDefault();

  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const time = snappedTime(day, pointerMinutesAt(e.clientY - rect.top, slotHeight.value));

  if (time === null) {
    hoveredSlot.value = null;
    return;
  }

  hoveredSlot.value = { day, time };
};

/** Zones du jour où chaque créneau vérifie `matches`, en position dans la colonne. */
const getZones = (day: string, matches: (day: string, time: string) => boolean) =>
  zonesOf(day, matches, slotHeight.value).map((zone) => ({ top: zone.offset, height: zone.size }));
</script>

<template>
  <div>
    <div v-if="hasEvents" ref="wrapper" class="timetable-wrapper" :style="gridLineVars">
      <div class="timetable-header" :style="{ gridTemplateColumns }">
        <div class="timetable-header__time-cell">
          <span
            v-if="frozen"
            class="inline-flex"
            title="Semaine réalisée : l'emploi du temps est gelé"
            role="img"
            aria-label="Semaine réalisée : l'emploi du temps est gelé"
          >
            <Icon name="Snowflake" :size="18" color="#3b82f6" />
          </span>
        </div>
        <div v-for="day in DAYS" :key="day" class="timetable-header__day-cell">
          {{ day }}
        </div>
      </div>
      <div v-if="bands.length > 0" class="timetable-groups" :style="{ gridTemplateColumns }">
        <div class="timetable-groups__time-cell" />
        <div v-for="day in DAYS" :key="`groupes-${day}`" class="timetable-groups__day">
          <div
            v-for="band in bands"
            :key="band.name"
            class="timetable-groups__band"
            :class="{ 'timetable-groups__band--first': band.leaves[0]?.edge === 'none' }"
            :style="{ flexGrow: band.leaves.length }"
          >
            <span
              class="timetable-groups__name"
              :style="{ backgroundColor: band.labelBackground }"
              >{{ band.name }}</span
            >
            <span v-if="band.hasLeafLabels" class="timetable-groups__leaves">
              <span
                v-for="leaf in band.leaves"
                :key="leaf.id"
                class="timetable-groups__leaf"
                :style="{ backgroundColor: leaf.background }"
                >{{ leaf.label }}</span
              >
            </span>
          </div>
        </div>
      </div>
      <div
        class="timetable-body"
        data-grid-area
        :style="{ height: `${gridHeight}px`, gridTemplateColumns }"
      >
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
          @dragover="onDragOverColumn($event, column.day)"
          @dragleave="onDragLeave"
          @drop="onDropColumn($event, column.day)"
        >
          <div
            v-for="leaf in bandLeaves"
            :key="`bande-${column.day}-${leaf.id}`"
            class="timetable-band"
            :class="`timetable-band--${leaf.edge}`"
            :style="{
              left: `${(leaf.index * 100) / bandLeaves.length}%`,
              width: `${100 / bandLeaves.length}%`,
              backgroundColor: leaf.background,
            }"
          />
          <div class="timetable-hour-lines" :style="hourLinesOverlayStyle" />
          <div
            v-if="column.day === 'Samedi'"
            class="timetable-blocked-zone"
            :style="{
              top: `${((SATURDAY_CLOSING_MINUTES - START_MINUTES) / SLOT_MINUTES) * slotHeight}px`,
              height: `${((END_MINUTES - SATURDAY_CLOSING_MINUTES) / SLOT_MINUTES) * slotHeight}px`,
            }"
          />
          <div
            v-else
            class="timetable-blocked-zone"
            :style="{
              top: `${((19 * 60 + 30 - START_MINUTES) / SLOT_MINUTES) * slotHeight}px`,
              height: `${((END_MINUTES - (19 * 60 + 30)) / SLOT_MINUTES) * slotHeight}px`,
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
            :class="{
              'timetable-ghost-event--forceable': isSlotForceable(column.day, hoveredSlot.time),
            }"
            :style="ghostStyle"
          >
            <div class="timetable-ghost-event__label">
              <span>{{ extractResourceCode(activeDraggedEvent.teaching?.title ?? '') }}</span>
              <span>{{ ghostLabel }}</span>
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
              'timetable-event--evaluation': item.tiersTempsMarkerTop !== null,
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

            <div v-if="item.isShortEvent || compact" class="timetable-event__text">
              <p class="timetable-event__title">
                {{ item.resourceCode }}
                <span
                  v-if="item.tiersTempsEndTime"
                  class="timetable-event__tiers-temps-short"
                  :aria-label="`Tiers temps jusqu'à ${item.tiersTempsEndTime}`"
                  >TT {{ item.tiersTempsEndTime }}</span
                >
                <span
                  v-if="!isExporting && postponedFromWeek(item.event.postponement)"
                  class="timetable-event__postponed"
                  :title="`Reporté depuis ${postponedFromWeek(item.event.postponement)}`"
                >
                  <History :size="12" aria-hidden="true" />
                  <span class="sr-only">Reporté depuis</span>
                  <span :class="{ 'sr-only': item.isShortEvent || compact }">{{
                    postponedFromWeek(item.event.postponement)
                  }}</span>
                </span>
              </p>
              <p class="timetable-event__compact">
                <span v-if="item.groupLabel">{{ item.groupLabel }} · </span>{{ item.roomLabel }} ·
                {{ item.professorNames }}
              </p>
            </div>
            <div v-else class="timetable-event__text">
              <p class="timetable-event__title">
                {{ item.resourceCode }}
                <span
                  v-if="!isExporting && postponedFromWeek(item.event.postponement)"
                  class="timetable-event__postponed"
                  :title="`Reporté depuis ${postponedFromWeek(item.event.postponement)}`"
                >
                  <History :size="12" aria-hidden="true" />
                  <span class="sr-only">Reporté depuis</span>
                  <span :class="{ 'sr-only': item.isShortEvent || compact }">{{
                    postponedFromWeek(item.event.postponement)
                  }}</span>
                </span>
              </p>
              <p class="timetable-event__info">
                <span v-if="item.groupLabel">{{ item.groupLabel }} · </span>{{ item.roomLabel }}
              </p>
              <p class="timetable-event__prof">{{ item.professorNames }}</p>
              <p v-if="item.tiersTempsEndTime" class="timetable-event__tiers-temps">
                Tiers temps jusqu'à {{ item.tiersTempsEndTime }}
              </p>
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
      <p class="text-xs text-slate-600 mb-1">
        {{ hoveredEventInfo.event.type }} · {{ hoveredEventInfo.startTime }} -
        {{ hoveredEventInfo.endTime }}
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
  display: flex;
  align-items: center;
  justify-content: center;
  /* Ombre intérieure plutôt que bordure : pas de biseau là où elle rejoint le trait du jour. */
  box-shadow: inset 0 -1px 0 var(--grid-line-subgroup);
  border-top: 2px solid var(--grid-line-day);
  border-left: 2px solid var(--grid-line-day);
}

.timetable-header__day-cell {
  text-align: center;
  padding-bottom: 0.5rem;
  box-shadow: inset 0 -1px 0 var(--grid-line-subgroup);
  border-top: 2px solid var(--grid-line-day);
  border-left: 2px solid var(--grid-line-day);
}

.timetable-header__day-cell:last-of-type {
  border-right: 2px solid var(--grid-line-day);
}

/* Noms des colonnes de groupes, sous chaque jour : le groupe une fois, ses sous-groupes dessous. */
.timetable-groups {
  display: grid;
  min-width: 660px;
  font-size: 0.75rem;
  line-height: 1.5;
}

.timetable-groups__time-cell {
  border-left: 2px solid var(--grid-line-day);
}

/* Pas de trait en bas : le premier trait d'heure du corps sépare déjà les noms de la grille. */
.timetable-groups__day {
  display: flex;
  border-left: 2px solid var(--grid-line-day);
}

.timetable-groups__day:last-of-type {
  border-right: 2px solid var(--grid-line-day);
}

.timetable-groups__band {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

/*
 * Séparateurs dessinés par-dessus, sans prendre de place : une bordure élargirait la bande d'un
 * pixel et décalerait le trait par rapport à celui des bandes du corps, placées en %.
 */
.timetable-groups__band:not(.timetable-groups__band--first)::before,
.timetable-groups__leaf + .timetable-groups__leaf::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 1px;
  z-index: 1;
  pointer-events: none;
}

.timetable-groups__band:not(.timetable-groups__band--first)::before {
  background-color: var(--grid-line-group);
}

.timetable-groups__leaf + .timetable-groups__leaf::before {
  background-color: var(--grid-line-subgroup);
}

.timetable-groups__name {
  text-align: center;
  font-weight: 700;
  color: #0f172a;
}

.timetable-groups__leaves {
  display: flex;
  border-top: 1px solid var(--grid-line-subgroup);
}

.timetable-groups__leaf {
  position: relative;
  flex: 1 1 0;
  text-align: center;
  font-weight: 600;
  color: #475569;
}

.timetable-body {
  display: grid;
  grid-template-columns: 56px repeat(6, minmax(100px, 1fr));
  position: relative;
  min-width: 660px;
}

.timetable-time-axis {
  position: relative;
  border-left: 2px solid var(--grid-line-day);
  border-bottom: 2px solid var(--grid-line-day);
}

.timetable-time-slot {
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding-right: 0.75rem;
  font-size: 0.8rem;
  color: #64748b;
  border-top: 1px dashed var(--grid-line-half-hour);
}

.timetable-time-slot--hour {
  color: #475569;
  font-weight: 500;
  border-top: 1px solid var(--grid-line-hour);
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
  border-left: 2px solid var(--grid-line-day);
  border-bottom: 2px solid var(--grid-line-day);
}

.timetable-day-column:last-of-type {
  border-right: 2px solid var(--grid-line-day);
}

/* Colonne d'un sous-groupe, sous les traits des heures et les cours. */
.timetable-band {
  position: absolute;
  top: 0;
  bottom: 0;
  pointer-events: none;
}

.timetable-band--group {
  border-left: 1px solid var(--grid-line-group);
}

.timetable-band--subgroup {
  border-left: 1px solid var(--grid-line-subgroup);
}

.timetable-hour-lines {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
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
  z-index: 3;
  background-color: rgba(34, 197, 94, 0.22);
  border: 2px solid #15803d;
  border-radius: 0.5rem;
  pointer-events: none;
  transition: all 0.1s ease;
}

/* Possible après confirmation : même code que la zone orange */
.timetable-ghost-event--forceable {
  background-color: rgba(245, 158, 11, 0.2);
  border: 2px dashed rgba(217, 119, 6, 0.9);
}

.timetable-ghost-event__label {
  display: flex;
  flex-direction: column;
  padding: 0.25rem 0.375rem;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
  color: #14532d;
}

.timetable-ghost-event--forceable .timetable-ghost-event__label {
  color: #78350f;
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
  z-index: 2;
}

.timetable-event:hover {
  opacity: 0.9;
  z-index: 10;
  transform: translateY(-1px);
}

.timetable-event--dragging {
  opacity: 0.5;
}

.timetable-event__text {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 0.15rem;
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
  padding: 0.25rem 0.375rem;
}

/* Un fond derrière le texte : les pointillés du tiers temps ne le barrent pas. */
.timetable-event--evaluation .timetable-event__text {
  position: relative;
  align-self: flex-start;
  max-width: 100%;
  padding-bottom: 0.25em;
  background-color: var(--event-background);
}

.timetable-event__postponed {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: 2px;
  padding: 0 5px 0 3px;
  border: 1px solid #c4b5fd;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.85);
  color: #5b21b6;
  font-size: 11px;
  font-weight: 700;
  line-height: 15px;
  vertical-align: 1px;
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

.timetable-event__tiers-temps-short {
  margin-left: 0.25em;
  font-size: 0.8em;
  font-style: italic;
  white-space: nowrap;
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
