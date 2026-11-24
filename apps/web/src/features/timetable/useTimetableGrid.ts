import { computed, onMounted, ref, watch } from 'vue';
import type { PlacementOptionsResponse } from '@unilim-edt/shared';
import { isAxiosError } from 'axios';
import { api } from '@/api/client';
import { toPlacementPayload } from '@/services/adapters';
import { getSlotTypes } from '@/services/displayService';
import { useCalendarStore } from '@/stores/calendar';
import type { EdtEvent, EventDropPayload, EventHoverSource } from '@/types/models/edt';
import { toEditPopupData } from './editPopupData';
import { DAYS, START_MINUTES, SLOT_MINUTES, isBlockedSlot } from './gridTime';
import { refusalMessage } from './placementRefusal';
import { matchingRanges } from './slotZones';

/** Ce que les deux grilles reçoivent en commun de la page. */
export interface TimetableGridProps {
  events: EdtEvent[];
  isEditMode?: boolean;
  externalDraggedEvent?: EdtEvent | null;
}

/** Événements que les deux grilles renvoient à la page. */
export interface TimetableGridEmit {
  (e: 'event-drop', payload: EventDropPayload): void;
  (e: 'refresh'): void;
  (e: 'placement-refused', message: string): void;
}

/** Infobulle d'un cours survolé : son contenu et sa position à l'écran. */
export interface HoveredEventInfo extends EventHoverSource {
  style: Record<string, string>;
}

/** Couleurs par défaut des types de cours, si `/course-type-styles` ne répond pas. */
const FALLBACK_TYPE_COLORS: Record<string, string> = {
  CM: '#FFFF0C',
  TD: '#FFBBB4',
  TP: '#B4FFFF',
  SAE: '#A0FFA0',
};

/**
 * Comportement commun des grilles d'emploi du temps : couleurs des types de cours, infobulle,
 * glisser-déposer (cases possibles, refus, dépôt), fenêtre de modification et mise en attente.
 * Chaque grille garde sa géométrie (colonnes ou lignes) et la case survolée qui va avec
 * (`HoveredSlot`).
 */
export function useTimetableGrid<HoveredSlot extends { day: string; time: string }>(
  props: TimetableGridProps,
  emit: TimetableGridEmit,
) {
  const calendarStore = useCalendarStore();

  const typeColors = ref<Record<string, string>>({});

  onMounted(async () => {
    try {
      const slotTypes = await getSlotTypes();
      slotTypes.forEach((type) => {
        typeColors.value[type.acronym] = type.color;
      });
      // Forcer la couleur SAE même si elle n'est pas en BDD
      typeColors.value['SAE'] = '#A0FFA0';
    } catch (error) {
      console.error('Erreur lors du chargement des types de slots:', error);
      typeColors.value = { ...FALLBACK_TYPE_COLORS };
    }
  });

  const hasEvents = computed(() => props.events.length > 0);

  // Infobulle du cours survolé
  const hoveredEventInfo = ref<HoveredEventInfo | null>(null);

  const onEventMouseEnter = (e: MouseEvent, item: EventHoverSource) => {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    let top = rect.top - 8;
    const left = rect.left + rect.width / 2;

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

  // Glisser-déposer : le cours tiré d'ici ou de la zone d'attente, et la case visée
  const draggedEvent = ref<EdtEvent | null>(null);
  const hoveredSlot = ref<HoveredSlot | null>(null);
  const activeDraggedEvent = computed(
    () => draggedEvent.value || props.externalDraggedEvent || null,
  );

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

  /** Le pointeur quitte la colonne ou la ligne (pas pour l'un de ses enfants). */
  const onDragLeave = (e: DragEvent) => {
    const relatedTarget = e.relatedTarget as HTMLElement;
    const currentTarget = e.currentTarget as HTMLElement;

    if (currentTarget.contains(relatedTarget)) return;

    hoveredSlot.value = null;
  };

  // Cases possibles pour le cours tiré, demandées à l'API au début du glisser
  const availabilityMap = ref<Record<number, Record<string, boolean>>>({});
  // Pourquoi un créneau est refusé, avec le même index que `availabilityMap`.
  const reasonsMap = ref<Record<number, Record<string, string>>>({});
  // Créneaux refusés seulement pour un enseignant indisponible : on peut y déposer le cours, la
  // page demande alors confirmation avant de le placer.
  const forceableMap = ref<Record<number, Record<string, true>>>({});
  const isLoadingAvailability = ref(false);

  const clearAvailability = () => {
    availabilityMap.value = {};
    reasonsMap.value = {};
    forceableMap.value = {};
  };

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
          clearAvailability();
        } finally {
          isLoadingAvailability.value = false;
        }
      } else {
        clearAvailability();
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

  /** Créneau possible seulement en passant outre une règle, après confirmation. */
  const isSlotForceable = (day: string, time: string): boolean =>
    !isSlotAvailable(day, time) && forceableMap.value[DAYS.indexOf(day)]?.[time] === true;

  /**
   * Zones du jour où chaque créneau vérifie `matches`, en pixels depuis le début de la journée
   * (`offset`) pour des cases de `slotSize` pixels : chaque grille les place dans son sens.
   */
  const zonesOf = (
    day: string,
    matches: (day: string, time: string) => boolean,
    slotSize: number,
  ): { offset: number; size: number }[] => {
    if (!activeDraggedEvent.value) return [];
    return matchingRanges(DAYS.indexOf(day), (time) => matches(day, time)).map((range) => ({
      offset: ((range.start - START_MINUTES) / SLOT_MINUTES) * slotSize,
      size: ((range.end - range.start) / SLOT_MINUTES) * slotSize,
    }));
  };

  /** Dépose le cours lâché à `day`, `time`, ou explique à la page pourquoi c'est refusé. */
  const dropAt = (event: EdtEvent, day: string, time: string) => {
    const closed = isBlockedSlot(day, time);
    // Avant de lâcher le cours tiré : `canDropOnSlot` en a besoin.
    const allowed = !closed && canDropOnSlot(day, time);
    hoveredSlot.value = null;
    draggedEvent.value = null;
    if (!allowed) {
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
    emit('event-drop', { event, day, time });
  };

  const openEditPopup = (event: EdtEvent) => {
    if (!props.isEditMode) return;
    calendarStore.showEditCalendarPopup(toEditPopupData(event));
  };

  const moveToWaitingZone = async (event: EdtEvent) => {
    if (!props.isEditMode) return;

    try {
      // Un cours est soit posé (jour et heure), soit en attente : les deux champs partent ensemble.
      // Passer par l'adaptateur, sinon le jour est envoyé sous un nom que l'API ignore et la base
      // refuse un cours avec un jour mais sans heure.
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

  return {
    typeColors,
    hasEvents,
    hoveredEventInfo,
    onEventMouseEnter,
    onEventMouseLeave,
    draggedEvent,
    hoveredSlot,
    activeDraggedEvent,
    onDragStart,
    onDragEnd,
    onDragLeave,
    isSlotAvailable,
    canDropOnSlot,
    isSlotForceable,
    zonesOf,
    dropAt,
    openEditPopup,
    moveToWaitingZone,
  };
}
