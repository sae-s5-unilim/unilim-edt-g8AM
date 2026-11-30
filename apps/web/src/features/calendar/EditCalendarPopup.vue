<script setup lang="ts">
import {
  erreurTiersTemps,
  type AvailabilityConflicts,
  type RoomBusyStatus,
  type TeachingPlanning,
} from '@unilim-edt/shared';
import ExtraTimeField from '@/features/calendar/ExtraTimeField.vue';
import { minutesFromHours } from '@/features/calendar/extraTime';
import { computed, ref, watch, useId } from 'vue';
import { isAxiosError } from 'axios';
import { api, errorMessage, errorDetails } from '@/api/client';
import { addPendingId } from '@/features/calendar/pendingSelection';
import { hoursError } from '@/features/calendar/durationError';
import {
  busyRoomsMessage,
  busySelectedIds,
  roomBusyLabel,
  splitBusyRooms,
  busyTeachersMessage,
  endTimeFor,
} from '@/features/calendar/busyTeachers';
import { indexToWeekday } from '@/services/adapters';
import { useRoomService } from '@/services/roomService';
import { useTeacherService } from '@/services/teacherService';
import Popup from '@/ui/popup/Popup.vue';
import RemovableChips from './RemovableChips.vue';
import Icon from '@/ui/Icon.vue';
import { useRoute } from 'vue-router';
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import { useCalendarStore } from '@/stores/calendar';
import { SlotType } from '@/types/models/calendars';
import { toPlacementPayload } from '@/services/adapters';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import ConfirmViolationsPopup from '@/features/timetable/ConfirmViolationsPopup.vue';
import { useConfirmPlacement } from '@/composables/useConfirmPlacement';
import AudienceSelect from '@/features/calendar/AudienceSelect.vue';
import {
  audienceOptionsForType,
  audienceValue,
  parseAudience,
  PROMOTION_AUDIENCE,
  type AudienceOption,
} from '@/features/calendar/audience';
import { usePromotionService } from '@/services/groups/promotionService';

const calendarStore = useCalendarStore();
// Une modification qui enfreint une règle qu'on peut passer outre (enseignant indisponible) est
// soumise à confirmation avant d'être enregistrée.
const placementConfirmation = useConfirmPlacement();
const showPopup = computed(() => calendarStore.showingEditCalendarPopup);

const formId = useId();
const hoursId = useId();
/** Durée maximale d'un créneau, en heures. */
const MAX_SLOT_HOURS = 11.5;
const popupData = computed(() => calendarStore.editCalendarPopupData);

const route = useRoute();
const isPrevisional = computed(() => route.path.includes('/calendrier-previsionnel'));

const emit = defineEmits<{
  (event: 'slot-updated'): void;
}>();

const slotDuration = ref('');
const initialDuration = ref('');

// Public du cours : seulement pour un cours de l'emploi du temps, dans sa promotion et selon son type
const promotionService = usePromotionService();
const allAudienceOptions = ref<AudienceOption[]>([]);
const audienceOptions = ref<AudienceOption[]>([]);
const audience = ref<string>(PROMOTION_AUDIENCE);
const initialAudience = ref<string>(PROMOTION_AUDIENCE);
/** Une copie reportée garde public, enseignants, durée et nature de l'original. */
const isPostponedCopy = computed(() => Boolean(popupData.value?.slot?.isPostponedCopy));

const canChangeAudience = computed(
  () => !isPrevisional.value && Boolean(popupData.value?.slot?.timetableId),
);

const loadAudienceOptions = (promotionId: number | undefined) => {
  allAudienceOptions.value = [];
  audienceOptions.value = [];
  if (!promotionId || !canChangeAudience.value) return;
  void promotionService
    .getAudienceOptions(promotionId)
    .then((options) => {
      allAudienceOptions.value = options;
      audienceOptions.value = audienceOptionsForType(options, String(popupData.value?.slot.type));
    })
    .catch((error) => {
      console.error('Erreur lors du chargement des groupes:', error);
    });
};
const isEvaluation = ref(false);
const extraTimeIncluded = ref(true);
const extraTimeMinutes = ref<number | null>(null);
const initialExtraTimeIncluded = ref(true);
const initialExtraTimeMinutes = ref<number | null>(null);
const durationMinutes = computed(() => minutesFromHours(slotDuration.value));
const isAutonomous = ref(false);
const initialIsAutonomous = ref(false);
const isLocked = ref(false);
const initialIsLocked = ref(false);

// Cours posé dans la grille de l'emploi du temps (un cours en attente n'a ni jour ni heure).
// Le verrou, qui fige son emplacement, et « Mettre en attente » n'ont de sens que pour lui.
const isPlaced = computed(() => {
  const slot = popupData.value?.slot as { timetableId?: number; start?: string | null } | undefined;
  return !isPrevisional.value && Boolean(slot?.timetableId) && Boolean(slot?.start);
});
const canLock = isPlaced;

watch(isEvaluation, (newVal) => {
  if (newVal) {
    isAutonomous.value = false;
  }
});

const previousTeacherIdsBeforeAutonomous = ref<number[]>([]);

watch(isAutonomous, (newVal) => {
  if (newVal) {
    isEvaluation.value = false;
    if (teachersError.value && teachersError.value.includes('enseignant')) {
      teachersError.value = null;
    }
    if (selectedTeacherIds.value.length > 0) {
      previousTeacherIdsBeforeAutonomous.value = [...selectedTeacherIds.value];
      selectedTeacherIds.value = [];
    }
  } else {
    if (
      selectedTeacherIds.value.length === 0 &&
      previousTeacherIdsBeforeAutonomous.value.length > 0
    ) {
      selectedTeacherIds.value = [...previousTeacherIdsBeforeAutonomous.value];
    }
  }
});
const showConfirmation = ref(false);
const showDeleteConfirmation = ref(false);
const conflictWarnings = ref<string[]>([]);
const checkConflictsTimeout = ref<ReturnType<typeof setTimeout> | null>(null);
const allBusyTeacherIds = ref<number[]>([]);
const allBusyRoomIds = ref<number[]>([]);
// Pourquoi chaque salle est grisée : occupée (par qui) ou indisponible (pourquoi)
const roomStatuses = ref<RoomBusyStatus[]>([]);

const teacherOptions = ref<Array<{ id: number; name: string }>>([]);
const teachersLoading = ref(false);
const teachersError = ref<string | null>(null);
const teachersLoaded = ref(false);
const loadedYearId = ref<number | null>(null);
const teachingYearId = ref<number | null>(null);
const selectedTeacherIds = ref<number[]>([]);
const initialTeacherIds = ref<number[]>([]);
const teacherIdToAdd = ref<number | ''>('');

const selectedRoomIds = ref<number[]>([]);
const initialRoomIds = ref<number[]>([]);
const roomIdToAdd = ref<number | ''>('');
const roomOptions = ref<Array<{ id: number; name: string }>>([]);
const roomsLoading = ref(false);
const roomsError = ref<string | null>(null);

const timeError = ref<string | null>(null);
const apiError = ref<string | null>(null);
const timeErrorDetails = ref<string[]>([]);

const teachersSelectionChanged = computed(() => {
  const current = [...selectedTeacherIds.value].sort((a, b) => a - b);
  const initial = [...initialTeacherIds.value].sort((a, b) => a - b);
  if (current.length !== initial.length) {
    return true;
  }
  return current.some((id, index) => id !== initial[index]);
});

const roomsSelectionChanged = computed(() => {
  const current = [...selectedRoomIds.value].sort((a, b) => a - b);
  const initial = [...initialRoomIds.value].sort((a, b) => a - b);
  if (current.length !== initial.length) {
    return true;
  }
  return current.some((id, index) => id !== initial[index]);
});

const hasChanges = computed(() => {
  const initialIsEvaluation = !!(popupData.value?.slot?.isEvaluation ?? false);
  return (
    slotDuration.value !== initialDuration.value ||
    teachersSelectionChanged.value ||
    roomsSelectionChanged.value ||
    isEvaluation.value !== initialIsEvaluation ||
    extraTimeIncluded.value !== initialExtraTimeIncluded.value ||
    extraTimeMinutes.value !== initialExtraTimeMinutes.value ||
    isAutonomous.value !== initialIsAutonomous.value ||
    isLocked.value !== initialIsLocked.value ||
    audience.value !== initialAudience.value
  );
});

const syncTeacherSelection = (ids: number[]) => {
  const normalized = Array.isArray(ids) ? ids.map((id) => Number(id)) : [];
  selectedTeacherIds.value = [...normalized];
  initialTeacherIds.value = [...normalized];
};

const syncRoomSelection = (ids: number[]) => {
  const normalized = Array.isArray(ids) ? ids.map((id) => Number(id)) : [];
  selectedRoomIds.value = [...normalized];
  initialRoomIds.value = [...normalized];
};

const resetTeacherOptionState = () => {
  teachersLoaded.value = false;
  loadedYearId.value = null;
  teacherOptions.value = [];
  teachersError.value = null;
  teacherIdToAdd.value = '';
  teachingYearId.value = null;
};

const resolveTeachingYearId = async (): Promise<number | null> => {
  if (teachingYearId.value) {
    return teachingYearId.value;
  }

  const teachingId = popupData.value?.slot?.teachingId;
  if (!teachingId) {
    return null;
  }

  try {
    // Prévisionnel d'un enseignement : axe « Calendrier et EDT » (501 pour l'instant).
    const { data } = await api.get<TeachingPlanning>(`/teachings/${teachingId}/planning`);
    const resolvedYearId = data.year?.id ?? null;
    if (resolvedYearId) {
      teachingYearId.value = resolvedYearId;
      return resolvedYearId;
    }
  } catch (error) {
    console.error("Erreur lors de la récupération de l'année de l'enseignement:", error);
    teachersError.value = "Impossible de déterminer l'année de ce créneau.";
  }

  return null;
};

const fetchTeacherOptions = async () => {
  if (teachersLoading.value) {
    return;
  }

  const yearId = await resolveTeachingYearId();
  if (!yearId) {
    return;
  }

  if (teachersLoaded.value && loadedYearId.value === yearId) {
    return;
  }

  try {
    teachersLoading.value = true;
    teachersError.value = null;
    const data = await useTeacherService().getTeachers(yearId);
    teacherOptions.value = data.map((teacher) => ({
      id: teacher.id,
      name:
        `${teacher.firstname ?? ''} ${teacher.lastname ?? ''}`.trim() ||
        teacher.name ||
        teacher.code ||
        `Prof ${teacher.id}`,
    }));
    teachersLoaded.value = true;
    loadedYearId.value = yearId;
  } catch (error) {
    console.error('Erreur lors du chargement des enseignants:', error);
    teachersError.value = 'Impossible de charger la liste des enseignants.';
  } finally {
    teachersLoading.value = false;
  }
};

const getFallbackTeacherName = (id: number) => {
  const slotTeachers = popupData.value?.slot?.teachers ?? [];
  const slotTeacher = slotTeachers.find((teacher) => teacher.id === id);
  if (slotTeacher?.code) {
    return slotTeacher.code;
  }

  return `Prof ${id}`;
};

const fetchRoomOptions = async () => {
  if (roomOptions.value.length > 0) return; // Already loaded

  try {
    roomsLoading.value = true;
    roomsError.value = null;
    roomOptions.value = await useRoomService().getRooms();
  } catch (error) {
    console.error('Erreur lors du chargement des salles:', error);
    roomsError.value = 'Impossible de charger la liste des salles.';
  } finally {
    roomsLoading.value = false;
  }
};

watch(selectedTeacherIds, () => {
  if (teachersError.value && teachersError.value.includes('enseignant')) {
    teachersError.value = null;
  }
});

watch(selectedRoomIds, () => {
  if (roomsError.value && roomsError.value.includes('salle')) {
    roomsError.value = null;
  }
});

const selectedTeachersDetails = computed(() => {
  return selectedTeacherIds.value.map((id) => {
    const option = teacherOptions.value.find((teacher) => teacher.id === id);
    if (option) {
      return option;
    }

    return {
      id,
      name: getFallbackTeacherName(id),
    };
  });
});

const availableTeacherOptions = computed(() => {
  return teacherOptions.value.filter((teacher) => !selectedTeacherIds.value.includes(teacher.id));
});

const groupedTeacherOptions = computed(() => {
  const available = availableTeacherOptions.value.filter(
    (t) => !allBusyTeacherIds.value.includes(t.id),
  );
  const busy = availableTeacherOptions.value.filter((t) => allBusyTeacherIds.value.includes(t.id));

  return { available, busy };
});

const selectedRoomsDetails = computed(() => {
  return selectedRoomIds.value.map((id) => {
    const option = roomOptions.value.find((room) => room.id === id);
    if (option) {
      return option;
    }
    // Fallback if room not in options yet (though we load all rooms)
    const assigned = popupData.value?.slot?.assigned_rooms?.find((r) => r.id === id);
    return assigned ? { id, name: assigned.name } : { id, name: `Salle ${id}` };
  });
});

/**
 * Salles déclarées possibles pour l'enseignement et le type de cours. Un créneau prévisionnel
 * n'en réserve aucune : la salle se choisit quand le cours entre dans l'emploi du temps (#126).
 */
const possibleRoomsDetails = computed(() => {
  const ids = popupData.value?.slot?.possibleRoomIds ?? [];
  return ids.map(
    (id) => roomOptions.value.find((room) => room.id === id) ?? { id, name: `Salle ${id}` },
  );
});

const availableRoomOptions = computed(() => {
  return roomOptions.value.filter((room) => !selectedRoomIds.value.includes(room.id));
});

const groupedRoomOptions = computed(() => {
  const available = availableRoomOptions.value.filter((r) => !allBusyRoomIds.value.includes(r.id));
  const busy = availableRoomOptions.value.filter((r) => allBusyRoomIds.value.includes(r.id));

  return { available, busy };
});

const handleAddTeacher = () => {
  // Un enseignant occupé à cet horaire ne s'assigne pas (#329)
  if (allBusyTeacherIds.value.includes(Number(teacherIdToAdd.value))) {
    teacherIdToAdd.value = '';
    return;
  }
  const withPending = addPendingId(selectedTeacherIds.value, teacherIdToAdd.value);

  if (withPending !== selectedTeacherIds.value) {
    selectedTeacherIds.value = withPending;

    // Trigger availability check immediately
    if (checkConflictsTimeout.value) clearTimeout(checkConflictsTimeout.value);
    checkConflictsTimeout.value = setTimeout(() => {
      void checkConflicts();
    }, 100);
  }
  teacherIdToAdd.value = '';
};

const handleAddRoom = () => {
  // Une salle occupée à cet horaire ne s'assigne pas
  if (allBusyRoomIds.value.includes(Number(roomIdToAdd.value))) {
    roomIdToAdd.value = '';
    return;
  }
  const withPending = addPendingId(selectedRoomIds.value, roomIdToAdd.value);

  if (withPending !== selectedRoomIds.value) {
    selectedRoomIds.value = withPending;

    // Trigger availability check immediately
    if (checkConflictsTimeout.value) clearTimeout(checkConflictsTimeout.value);
    checkConflictsTimeout.value = setTimeout(() => {
      void checkConflicts();
    }, 100);
  }
  roomIdToAdd.value = '';
};

const removeTeacher = (teacherId: number) => {
  selectedTeacherIds.value = selectedTeacherIds.value.filter((id) => id !== teacherId);
};

const removeRoom = (roomId: number) => {
  selectedRoomIds.value = selectedRoomIds.value.filter((id) => id !== roomId);
};

watch(
  popupData,
  (data) => {
    if (data?.slot) {
      isEvaluation.value = !!(data.slot.isEvaluation ?? false);
      initialExtraTimeIncluded.value = data.slot.isExtraTimeIncluded ?? true;
      extraTimeIncluded.value = initialExtraTimeIncluded.value;
      initialExtraTimeMinutes.value = data.slot.extraTimeMinutes ?? null;
      extraTimeMinutes.value = initialExtraTimeMinutes.value;
      initialIsAutonomous.value = Boolean(data.slot.isAutonomous);
      isAutonomous.value = initialIsAutonomous.value;
      previousTeacherIdsBeforeAutonomous.value = [];
      initialIsLocked.value = !!(data.slot.isLocked ?? false);
      isLocked.value = initialIsLocked.value;
      initialDuration.value = data.slot.hours.toString();
      slotDuration.value = initialDuration.value;

      initialAudience.value = audienceValue(data.slot.groupId, data.slot.subgroupId);
      audience.value = initialAudience.value;
      loadAudienceOptions(data.groupData?.promotionId);

      const slotTeacherIds =
        Array.isArray(data.slot.teacherIds) && data.slot.teacherIds.length
          ? data.slot.teacherIds
          : (data.slot.teachers ?? []).map((teacher) => teacher.id);
      syncTeacherSelection(slotTeacherIds);

      const slotRoomIds = (data.slot.assigned_rooms ?? []).map((room) => room.id);
      syncRoomSelection(slotRoomIds);

      resetTeacherOptionState();

      if (showPopup.value) {
        void fetchTeacherOptions();
        void fetchRoomOptions();
      }
    } else {
      isEvaluation.value = false;
      initialExtraTimeIncluded.value = true;
      extraTimeIncluded.value = true;
      initialExtraTimeMinutes.value = null;
      extraTimeMinutes.value = null;
      initialIsAutonomous.value = false;
      isAutonomous.value = false;
      previousTeacherIdsBeforeAutonomous.value = [];
      initialIsLocked.value = false;
      isLocked.value = false;
      initialDuration.value = '';
      slotDuration.value = '';
      initialAudience.value = PROMOTION_AUDIENCE;
      audience.value = PROMOTION_AUDIENCE;
      allAudienceOptions.value = [];
      audienceOptions.value = [];
      syncTeacherSelection([]);
      syncRoomSelection([]);
      resetTeacherOptionState();
    }
  },
  { immediate: true },
);

watch(
  showPopup,
  (visible) => {
    if (visible) {
      void fetchTeacherOptions();
      void fetchRoomOptions();
    } else {
      teacherIdToAdd.value = '';
      roomIdToAdd.value = '';
    }
  },
  { immediate: true },
);

const closePopup = () => {
  if (hasChanges.value) {
    showConfirmation.value = true;
  } else {
    calendarStore.hideEditCalendarPopup();
  }
};

const checkConflicts = async () => {
  conflictWarnings.value = [];
  if (!popupData.value?.slot) return;

  const slot = popupData.value.slot;
  const start = slot.start;
  const day = slot.day;

  if (!start || day === undefined || day === null) return;

  const duration = Number.parseFloat(slotDuration.value);
  if (Number.isNaN(duration) || duration <= 0) return;

  // La durée du formulaire est en heures : voir endTimeFor
  const endTime = endTimeFor(start, duration);

  const weekday = indexToWeekday(day);
  if (weekday === null) return;

  try {
    const { data } = await api.post<AvailabilityConflicts>('/slots/check-availability', {
      weekId: slot.weekId,
      weekday,
      startTime: start.substring(0, 5),
      endTime,
      teacherIds: selectedTeacherIds.value,
      roomIds: selectedRoomIds.value,
      excludeTimetableEntryId: slot.timetableId ?? null,
    });

    const warns: string[] = [];
    if (data.busyTeachers.length) {
      warns.push(`Enseignants occupés : ${data.busyTeachers.join(', ')}`);
    }
    const busyRooms = splitBusyRooms(
      selectedRoomIds.value,
      data.roomStatuses,
      (id) => roomOptions.value.find((room) => room.id === id)?.name ?? `Salle ${id}`,
    );
    if (busyRooms.occupied.length) {
      warns.push(`Salles occupées : ${busyRooms.occupied.join(', ')}`);
    }
    if (busyRooms.unavailable.length) {
      warns.push(`Salles indisponibles : ${busyRooms.unavailable.join(', ')}`);
    }
    conflictWarnings.value = warns;

    allBusyTeacherIds.value = data.allBusyTeacherIds;
    allBusyRoomIds.value = data.allBusyRoomIds;
    roomStatuses.value = data.roomStatuses;
  } catch (e) {
    console.error('La vérification des conflits a échoué', e);
  }
};

watch(
  [selectedTeacherIds, selectedRoomIds, slotDuration],
  () => {
    if (checkConflictsTimeout.value) clearTimeout(checkConflictsTimeout.value);

    checkConflictsTimeout.value = setTimeout(() => {
      void checkConflicts();
    }, 500);
  },
  { deep: true },
);

// `immediate` : la fenêtre est souvent déjà ouverte au moment où ce composant est monté, et il faut
// connaître les enseignants et salles occupés dès l'ouverture, pas seulement après un premier choix.
watch(
  showPopup,
  (v) => {
    if (v) {
      // Delay slightly to ensure data is populated
      setTimeout(checkConflicts, 100);
    } else {
      conflictWarnings.value = [];
    }
  },
  { immediate: true },
);

const confirmClose = () => {
  showConfirmation.value = false;
  showDeleteConfirmation.value = false;
  calendarStore.hideEditCalendarPopup();
};

const cancelClose = () => {
  showConfirmation.value = false;
};

const updateSlot = async () => {
  if (!popupData.value) return;

  timeError.value = null;
  timeErrorDetails.value = [];
  timeError.value = hoursError(slotDuration.value, MAX_SLOT_HOURS);
  if (timeError.value) return;
  const parsedDuration = Number.parseFloat(slotDuration.value);
  const extraTime = {
    isEvaluation: isEvaluation.value,
    isExtraTimeIncluded: extraTimeIncluded.value,
    extraTimeMinutes: extraTimeMinutes.value,
  };
  if (erreurTiersTemps(durationMinutes.value, extraTime)) return;

  teachersError.value = null;
  roomsError.value = null;
  if (!isAutonomous.value && !selectedTeacherIds.value.length) {
    console.error('Aucun enseignant sélectionné pour le créneau.');
    teachersError.value = 'Sélectionnez au moins un enseignant.';
    return;
  }

  try {
    if (!isPrevisional.value && popupData.value.slot.timetableId) {
      // Un enseignant ou une salle occupé(e) à cet horaire ne s'assigne pas : on revérifie juste
      // avant d'envoyer, la dernière vérification peut dater de la sélection précédente (#329).
      await checkConflicts();
      const busyIds = busySelectedIds(selectedTeacherIds.value, allBusyTeacherIds.value);
      if (busyIds.length > 0) {
        teachersError.value = busyTeachersMessage(
          busyIds.map(
            (id) =>
              selectedTeachersDetails.value.find((teacher) => teacher.id === id)?.name ?? `#${id}`,
          ),
        );
        return;
      }
      const busyRoomIds = busySelectedIds(selectedRoomIds.value, allBusyRoomIds.value);
      if (busyRoomIds.length > 0) {
        roomsError.value = busyRoomsMessage(
          busyRoomIds.map(
            (id) => selectedRoomsDetails.value.find((room) => room.id === id)?.name ?? `#${id}`,
          ),
        );
        return;
      }
      // Créneau de l'emploi du temps : l'API attend des minutes entières.
      const url = `/timetable-entries/${popupData.value.slot.timetableId}`;
      const body = {
        durationMinutes: Math.round(parsedDuration * 60),
        ...extraTime,
        isAutonomous: isAutonomous.value,
        isLocked: isLocked.value,
        teacherIds: selectedTeacherIds.value,
        roomIds: selectedRoomIds.value,
        // Le public n'est envoyé que s'il change : l'API revérifie alors le placement
        ...(audience.value !== initialAudience.value ? parseAudience(audience.value) : {}),
      };
      const saved = await placementConfirmation.saveWithConfirmation((force) =>
        api.patch(url, force ? { ...body, force } : body),
      );
      // L'utilisateur a renoncé : la fenêtre reste ouverte avec ses modifications.
      if (!saved) return;
    } else {
      // Créneau du calendrier prévisionnel. Les salles ne se choisissent pas ici :
      // elles découlent de l'enseignement et du type de cours (voir #126).
      await api.patch(`/slots/${popupData.value.slot.id}`, {
        durationMinutes: Math.round(parsedDuration * 60),
        ...extraTime,
        isAutonomous: isAutonomous.value,
        teacherIds: selectedTeacherIds.value,
      });
    }

    calendarStore.hideEditCalendarPopup();
    emit('slot-updated');
  } catch (error) {
    console.error('Erreur lors de la mise à jour du créneau:', error);
    timeErrorDetails.value = errorDetails(error);
    timeError.value = timeErrorDetails.value.length > 0 ? 'Créneau refusé :' : errorMessage(error);
  }
};

const deleteSlot = () => {
  if (!popupData.value) return;
  showDeleteConfirmation.value = true;
};

const canSplitToTp = computed(() => {
  if (isPrevisional.value || !popupData.value?.slot?.timetableId) return false;
  if (popupData.value.slot.type !== SlotType.TD) return false;
  if (isPostponedCopy.value || isEvaluation.value || !isAutonomous.value) return false;
  if (selectedTeacherIds.value.length > 0) return false;
  const parsed = parseAudience(audience.value);
  if (parsed.groupId === null || parsed.subgroupId !== null) return false;
  const groupOption = allAudienceOptions.value.find((opt) => opt.value === audience.value);
  if (!groupOption?.group) return false;
  const subgroupCount = allAudienceOptions.value.filter(
    (opt) => opt.group === groupOption.group && opt.value.startsWith('subgroup:'),
  ).length;
  return subgroupCount >= 2;
});

const splitSlotToTp = async () => {
  if (!popupData.value || isPrevisional.value) return;
  apiError.value = null;

  const { slot } = popupData.value;
  if (!slot.timetableId) {
    console.error('timetableId manquant : impossible de casser le cours en TP');
    apiError.value = "Une erreur s'est produite lors du découpage en TP. Veuillez réessayer.";
    return;
  }

  try {
    await api.post(`/timetable-entries/${slot.timetableId}/split`);

    calendarStore.hideEditCalendarPopup();
    emit('slot-updated');
  } catch (error) {
    console.error('Erreur lors du découpage du TD en TP:', error);
    apiError.value =
      errorMessage(error) ??
      "Une erreur s'est produite lors du découpage en TP. Veuillez réessayer.";
  }
};

const duplicateSlot = async () => {
  if (!popupData.value || isPrevisional.value) return;
  apiError.value = null;

  const { slot } = popupData.value;

  if (!slot.timetableId) {
    console.error('timetableId manquant : impossible de dupliquer le cours');
    apiError.value = "Une erreur s'est produite lors de la duplication. Veuillez réessayer.";
    return;
  }

  try {
    await api.post(`/timetable-entries/${slot.timetableId}/duplicate`);

    calendarStore.hideEditCalendarPopup();
    emit('slot-updated');
  } catch (error) {
    console.error('Erreur lors de la duplication du créneau:', error);
    // Message de l'API s'il y en a un ; sans réponse du serveur, un message générique
    apiError.value =
      isAxiosError(error) && error.response
        ? errorMessage(error)
        : "Une erreur s'est produite lors de la duplication. Veuillez réessayer.";
  }
};

const confirmDelete = async () => {
  if (!popupData.value) return;
  apiError.value = null;

  const { slot } = popupData.value;

  try {
    if (!isPrevisional.value && slot.timetableId) {
      // Cours de l'emploi du temps : `slot.id` y est l'identifiant de l'entrée d'EDT, pas
      // celui d'un créneau prévisionnel. On retire le cours de l'EDT, le créneau reste.
      await api.delete(`/timetable-entries/${slot.timetableId}`);
    } else {
      await api.delete(`/slots/${slot.id}`);
    }
    showDeleteConfirmation.value = false;
    calendarStore.hideEditCalendarPopup();
    emit('slot-updated');
  } catch (error) {
    console.error('Erreur lors de la suppression du créneau:', error);
    apiError.value = "Une erreur s'est produite lors de la suppression. Veuillez réessayer.";
  }
};

const cancelDelete = () => {
  showDeleteConfirmation.value = false;
};

const moveToWaitingZone = async () => {
  if (!popupData.value?.slot) return;
  const slot = popupData.value.slot;
  apiError.value = null;

  if (!slot.timetableId) {
    console.error('Missing timetableId cant move to waiting zone');
    return;
  }

  try {
    await api.patch(
      `/timetable-entries/${slot.timetableId}`,
      toPlacementPayload({ dayIndex: null, startTime: null }),
    );

    calendarStore.hideEditCalendarPopup();
    emit('slot-updated');
  } catch (error) {
    console.error("Erreur lors du déplacement en zone d'attente:", error);
    apiError.value =
      "Une erreur s'est produite lors du déplacement en zone d'attente. Veuillez réessayer.";
  }
};

const slotTypeLabel = computed(() => {
  if (!popupData.value) return '';
  switch (popupData.value.slot.type) {
    case SlotType.CM:
      return 'CM';
    case SlotType.TD:
      return 'TD';
    case SlotType.TP:
      return 'TP';
    default:
      return popupData.value.slot.type;
  }
});
</script>

<template>
  <Popup title="Modification du créneau" :show="showPopup" @close="closePopup">
    <template #content>
      <div
        v-if="conflictWarnings.length > 0"
        class="mb-4 p-3 bg-amber-50 rounded-md border border-amber-200"
      >
        <div
          v-for="(warning, index) in conflictWarnings"
          :key="index"
          class="flex items-start gap-2 text-amber-800 text-sm mb-1 last:mb-0"
        >
          <span class="mt-0.5 text-amber-500">⚠</span>
          <span>{{ warning }}</span>
        </div>
      </div>

      <form v-if="popupData" :id="formId" class="space-y-4" novalidate @submit.prevent="updateSlot">
        <p v-if="isPostponedCopy" class="text-xs text-violet-800 bg-violet-50 rounded px-2 py-1">
          Cours reporté : seuls son placement et ses salles peuvent être modifiés.
        </p>
        <div>
          <span class="text-sm text-gray-500">Type</span>
          <p class="text-base font-semibold text-gray-700">{{ slotTypeLabel }}</p>
        </div>
        <!-- Public du cours : seulement pour un cours placé de l'emploi du temps -->
        <div v-if="canChangeAudience && audienceOptions.length > 1">
          <label :for="`${formId}-audience`" class="block text-sm font-medium text-gray-700 mb-1"
            >Public</label
          >
          <fieldset :disabled="isPostponedCopy" class="contents">
            <AudienceSelect
              :id="`${formId}-audience`"
              v-model="audience"
              :options="audienceOptions"
            />
          </fieldset>
        </div>
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <label :for="`${formId}-teacher`" class="block text-sm font-medium text-gray-700"
              >Professeurs</label
            >
            <span class="text-xs text-gray-500"
              >{{ selectedTeacherIds.length }} sélectionné(s)</span
            >
          </div>

          <RemovableChips
            v-if="!isAutonomous"
            :items="selectedTeachersDetails"
            :empty-text="'Aucun professeur sélectionné.'"
            :disabled="isPostponedCopy"
            @remove="removeTeacher"
          />

          <div v-if="!isAutonomous" class="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              :id="`${formId}-teacher`"
              v-model.number="teacherIdToAdd"
              aria-label="Ajouter un professeur"
              name="teacher_to_add"
              class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              :disabled="teachersLoading || isAutonomous || isPostponedCopy"
              @change="handleAddTeacher"
            >
              <option value="" disabled>
                {{ teachersLoading ? 'Chargement...' : 'Ajouter un professeur…' }}
              </option>
              <optgroup label="Disponibles">
                <option
                  v-for="teacher in groupedTeacherOptions.available"
                  :key="teacher.id"
                  :value="teacher.id"
                >
                  {{ teacher.name }}
                </option>
              </optgroup>
              <optgroup label="Indisponibles/Occupés">
                <option
                  v-for="teacher in groupedTeacherOptions.busy"
                  :key="teacher.id"
                  :value="teacher.id"
                  class="text-gray-400"
                  disabled
                >
                  {{ teacher.name }} (Occupé)
                </option>
              </optgroup>
            </select>
          </div>
          <p class="text-xs text-gray-500">
            {{
              isAutonomous
                ? "Ce cours est en autonomie : aucun enseignant n'est assigné."
                : 'Supprimez/ajoutez les enseignants pour refléter le bon binôme.'
            }}
          </p>
          <p v-if="teachersError" class="text-xs text-rose-600">{{ teachersError }}</p>
        </div>

        <div v-if="isPrevisional" class="space-y-2">
          <span class="block text-sm font-medium text-gray-700">Salles possibles</span>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="room in possibleRoomsDetails"
              :key="room.id"
              class="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm"
            >
              {{ room.name }}
            </span>
            <span v-if="!possibleRoomsDetails.length" class="text-sm text-gray-500">
              Aucune salle déclarée pour cet enseignement et ce type de cours.
            </span>
          </div>
          <p class="text-xs text-gray-500">
            Le prévisionnel ne réserve pas de salle : elle se choisit lors du placement dans
            l'emploi du temps.
          </p>
        </div>

        <div v-if="!isPrevisional" class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <label :for="`${formId}-room`" class="block text-sm font-medium text-gray-700"
              >Salles</label
            >
            <span class="text-xs text-gray-500">{{ selectedRoomIds.length }} assignée(s)</span>
          </div>

          <RemovableChips
            :items="selectedRoomsDetails"
            empty-text="Aucune salle sélectionnée."
            @remove="removeRoom"
          />

          <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              :id="`${formId}-room`"
              v-model="roomIdToAdd"
              aria-label="Ajouter une salle"
              name="room_to_add"
              class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              :disabled="roomsLoading"
              @change="handleAddRoom"
            >
              <option value="" disabled>
                {{ roomsLoading ? 'Chargement...' : 'Ajouter une salle…' }}
              </option>
              <optgroup label="Disponibles">
                <option
                  v-for="room in groupedRoomOptions.available"
                  :key="room.id"
                  :value="room.id"
                >
                  {{ room.name }}
                </option>
              </optgroup>
              <optgroup label="Indisponibles/Occupées">
                <option
                  v-for="room in groupedRoomOptions.busy"
                  :key="room.id"
                  :value="room.id"
                  class="text-gray-400"
                  disabled
                >
                  {{ room.name }} ({{
                    roomBusyLabel(roomStatuses.find((s) => s.roomId === room.id))
                  }})
                </option>
              </optgroup>
            </select>
          </div>
          <p v-if="roomsError" class="text-xs text-rose-600">{{ roomsError }}</p>
        </div>

        <div>
          <label :for="hoursId" class="block text-sm font-medium text-gray-700 mb-1">Heures</label>
          <input
            :id="hoursId"
            v-model="slotDuration"
            type="number"
            name="duration"
            :aria-invalid="timeError ? 'true' : undefined"
            :aria-describedby="timeError ? `${hoursId}-erreur` : undefined"
            :disabled="isPostponedCopy"
            min="0.5"
            :max="MAX_SLOT_HOURS"
            step="0.5"
            placeholder="ex : 10.5"
            class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
          />
          <p v-if="timeError" :id="`${hoursId}-erreur`" class="text-xs text-rose-600 mt-4">
            {{ timeError }}
          </p>
          <ul v-if="timeErrorDetails.length" class="text-xs text-rose-600">
            <li v-for="detail in timeErrorDetails" :key="detail" class="list-disc ml-5">
              {{ detail }}
            </li>
          </ul>
        </div>

        <div class="flex items-center gap-2">
          <input
            id="isEvaluation"
            v-model="isEvaluation"
            type="checkbox"
            name="is_evaluation"
            :disabled="isPostponedCopy"
            class="rounded border-gray-300 text-emerald-600 shadow-sm focus:border-emerald-300 focus:ring focus:ring-emerald-200 focus:ring-opacity-50"
          />
          <label for="isEvaluation" class="text-sm font-medium text-gray-700 select-none"
            >Est une évaluation</label
          >
        </div>
        <ExtraTimeField
          v-if="isEvaluation"
          v-model:included="extraTimeIncluded"
          v-model:minutes="extraTimeMinutes"
          :duration-minutes="durationMinutes"
          :disabled="isPostponedCopy"
          class="ml-6"
        />

        <div class="flex items-center gap-2">
          <input
            id="isAutonomous"
            v-model="isAutonomous"
            type="checkbox"
            name="is_autonomous"
            :disabled="isPostponedCopy"
            class="rounded border-gray-300 text-emerald-600 shadow-sm focus:border-emerald-300 focus:ring focus:ring-emerald-200 focus:ring-opacity-50 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <label
            for="isAutonomous"
            class="text-sm font-medium select-none text-gray-700 cursor-pointer"
            >Autoriser un cours en autonomie</label
          >
        </div>

        <div v-if="canLock" class="flex flex-col gap-1">
          <div class="flex items-center gap-2">
            <input
              id="isLocked"
              v-model="isLocked"
              type="checkbox"
              name="is_locked"
              class="rounded border-gray-300 text-emerald-600 shadow-sm focus:border-emerald-300 focus:ring focus:ring-emerald-200 focus:ring-opacity-50"
            />
            <label
              for="isLocked"
              class="text-sm font-medium text-gray-700 select-none cursor-pointer"
            >
              Bloquer à la régénération
            </label>
          </div>
          <p class="text-xs text-gray-500">
            La génération automatique ne déplacera pas ce cours et ne le supprimera pas.
          </p>
          <p v-if="apiError" class="text-xs text-rose-600">{{ apiError }}</p>
        </div>

        <div v-if="!isPrevisional" class="flex gap-2">
          <button
            v-if="isPlaced"
            type="button"
            class="btn flex-1 border-amber-500 bg-amber-100 hover:bg-amber-200"
            :disabled="isPostponedCopy"
            :title="
              isPostponedCopy ? 'Un cours reporté ne peut pas être remis en attente' : undefined
            "
            @click="moveToWaitingZone"
          >
            Mettre en attente
          </button>
          <button
            type="button"
            class="btn btn-edit flex-1"
            :disabled="isPostponedCopy"
            :title="isPostponedCopy ? 'Un cours reporté ne peut pas être dupliqué' : undefined"
            @click="duplicateSlot"
          >
            Dupliquer
          </button>
          <button
            v-if="canSplitToTp"
            type="button"
            class="btn flex-1 border-sky-500 bg-sky-100 hover:bg-sky-200"
            @click="splitSlotToTp"
          >
            Casser en TP
          </button>
        </div>
      </form>
    </template>
    <template #footer>
      <!-- Maquette : supprimer à gauche ; enregistrer à droite, en vert dans le calendrier
           prévisionnel et en rose dans l'emploi du temps, précédé d'« Annuler ». -->
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="btn btn-danger mr-auto" @click="deleteSlot">
          <Icon name="Trash2" :size="16" color="currentColor" />
          Supprimer
        </button>
        <div class="ml-auto flex gap-2">
          <button v-if="!isPrevisional" type="button" class="btn" @click="closePopup">
            Annuler
          </button>
          <button
            type="submit"
            :form="formId"
            :disabled="!slotDuration"
            :class="['btn', isPrevisional ? 'btn-success' : 'btn-primary']"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </template>
  </Popup>

  <CloseWithoutSaveConfirmationPopup
    :show="showConfirmation"
    @close="confirmClose"
    @cancel="cancelClose"
  />

  <ConfirmViolationsPopup
    v-if="placementConfirmation.reasons.value"
    :show="true"
    :reasons="placementConfirmation.reasons.value"
    @confirm="placementConfirmation.confirm"
    @cancel="placementConfirmation.cancel"
  />
  <DeleteConfirmationPopup
    v-if="showDeleteConfirmation"
    :show="showDeleteConfirmation"
    @delete="confirmDelete"
    @cancel="cancelDelete"
  />
</template>
