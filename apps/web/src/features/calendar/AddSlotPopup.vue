<script setup lang="ts">
import { ref, computed, watch, useId } from 'vue';
import Popup from '@/ui/popup/Popup.vue';
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import { useCalendarStore } from '@/stores/calendar';
import { api, errorMessage } from '@/api/client';
import { addPendingId } from '@/features/calendar/pendingSelection';
import { useRoomService } from '@/services/roomService';
import { useTeacherService } from '@/services/teacherService';
import { useTeachingService } from '@/services/teachingService';
import { usePromotionService } from '@/services/groups/promotionService';
import { Teaching } from '@/types/models/teachings';
import { Period } from '@/types/models/periods';
import TeachingSearchSelect from './TeachingSearchSelect.vue';
import { minutesError } from './durationError';
import { type Teacher } from '@/types/models/teachers.js';
import { useGroupService } from '@/services/groups/groupService.js';
import { type Subgroup, type Group } from '@/types/models/groups.js';
import { useSubgroupService } from '@/services/groups/subgroupService.js';
import { courseTypeSchema } from '@unilim-edt/shared';

const calendarStore = useCalendarStore();
const promotionService = usePromotionService();
const groupService = useGroupService();
const subgroupService = useSubgroupService();
const showPopup = computed(() => calendarStore.showingAddSlotPopup);

const formId = useId();
const durationId = useId();
const popupData = computed(() => calendarStore.addSlotPopupData);

const periods = ref<Array<Period>>([]);

const emit = defineEmits<{
  (event: 'slot-created'): void;
}>();

// Form state
const selectedTeachingId = ref<number | ''>('');
const selectedRoomIds = ref<number[]>([]);
const selectedTeacherIds = ref<number[]>([]);
const duration = ref<number>(60);
const isEvaluation = ref(false);
const isAutonomous = ref(false);
const selectedType = ref<string>('CM');
const showConfirmation = ref(false);

watch(isEvaluation, (newVal) => {
  if (newVal) {
    isAutonomous.value = false;
  }
});

const previousTeacherIdsBeforeAutonomous = ref<number[]>([]);

watch(isAutonomous, (newVal) => {
  if (newVal) {
    isEvaluation.value = false;
    if (teachersError.value) {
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

// Data loading
const teachings = ref<Teaching[]>([]);
const teachingsLoading = ref(false);
const teachingsError = ref<string | null>(null);

const roomOptions = ref<Array<{ id: number; name: string }>>([]);
const roomsLoading = ref(false);
const roomsError = ref<string | null>(null);
const roomIdToAdd = ref<number | ''>('');

const teacherOptions = ref<Array<{ id: number; name: string }>>([]);
const teachersLoading = ref(false);
const teachersError = ref<string | null>(null);
const teacherIdToAdd = ref<number | ''>('');

const subgroupIdToAdd = ref<number | ''>('');
const subgroupOptions = ref<Array<{ id: number; name: string }>>([]);
const subgroupsLoading = ref(false);

const groupAndSubgroupOptions = ref<Array<{ id: number; name: string; subgroup: Subgroup[] }>>([]);
const groupOrSubgroupIdToAdd = ref<{ id: number; isGroup: boolean } | ''>('');
const groupsAndSubgroupsLoading = ref(false);

const timeError = ref<string | null>(null);
const createSlotError = ref<string | null>(null);

const slotTypes = courseTypeSchema.options;

const initialState = {
  selectedTeachingId: '' as number | '',
  selectedRoomIds: [] as number[],
  selectedTeacherIds: [] as number[],
  duration: 60,
  isEvaluation: false,
  isAutonomous: false,
  selectedType: popupData.value?.subgroupId ? 'TP' : popupData.value?.groupId ? 'TD' : 'CM',
};

const hasChanges = computed(() => {
  return (
    selectedTeachingId.value !== initialState.selectedTeachingId ||
    selectedRoomIds.value.length !== initialState.selectedRoomIds.length ||
    selectedTeacherIds.value.length !== initialState.selectedTeacherIds.length ||
    duration.value !== initialState.duration ||
    isEvaluation.value !== initialState.isEvaluation ||
    isAutonomous.value !== initialState.isAutonomous ||
    selectedType.value !== initialState.selectedType
  );
});

const resetForm = () => {
  selectedTeachingId.value = '';
  selectedRoomIds.value = [];
  selectedTeacherIds.value = [];
  previousTeacherIdsBeforeAutonomous.value = [];
  duration.value = 60;
  isEvaluation.value = false;
  isAutonomous.value = false;
  selectedType.value = popupData.value?.subgroupId ? 'TP' : popupData.value?.groupId ? 'TD' : 'CM';
  roomIdToAdd.value = '';
  teacherIdToAdd.value = '';
  groupOrSubgroupIdToAdd.value = '';
  subgroupIdToAdd.value = '';
};

const fetchTeachings = async () => {
  if (!popupData.value?.yearId) return;

  try {
    teachingsLoading.value = true;
    teachingsError.value = null;
    const data = await useTeachingService().getTeachings(popupData.value.yearId);
    teachings.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Erreur lors du chargement des ressources:', error);
    teachingsError.value = 'Impossible de charger la liste des ressources.';
  } finally {
    teachingsLoading.value = false;
  }
};

const fetchRoomOptions = async () => {
  if (roomOptions.value.length > 0) return;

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

const fetchTeacherOptions = async () => {
  if (!popupData.value?.yearId) return;

  try {
    teachersLoading.value = true;
    teachersError.value = null;
    const data = await useTeacherService().getTeachers(popupData.value.yearId);
    teacherOptions.value = Array.isArray(data)
      ? data.map((teacher: Teacher) => ({
          id: teacher.id,
          name:
            `${teacher.firstname ?? ''} ${teacher.lastname ?? ''}`.trim() ||
            teacher.name ||
            teacher.code ||
            `Prof ${teacher.id}`,
        }))
      : [];
  } catch (error) {
    console.error('Erreur lors du chargement des enseignants:', error);
    teachersError.value = 'Impossible de charger la liste des enseignants.';
  } finally {
    teachersLoading.value = false;
  }
};

const fetchPeriods = (promotionId: number, forceRefresh = false) => {
  void promotionService
    .getPeriods(promotionId, forceRefresh)
    .then((returnedPeriods: Period[]) => {
      periods.value = returnedPeriods;
    })
    .catch((error: unknown) => {
      console.error('Impossible de charger les périodes', error);
    });
};

const fetchGroupAndSubgroupOptions = async (forceRefresh = false) => {
  groupsAndSubgroupsLoading.value = true;

  await groupService
    .getGroups(popupData.value?.promotionId, popupData.value?.yearId, forceRefresh)
    .then((groups: Group[]) => {
      groupAndSubgroupOptions.value = Array.isArray(groups)
        ? groups.map((group: Group) => ({
            id: group.id,
            name: group.name,
            subgroup: group.subgroups ?? [],
          }))
        : [];
    })
    .catch((error: unknown) => {
      console.error('Erreur lors du chargement des groupes:', error);
    });

  groupsAndSubgroupsLoading.value = false;
};

const fetchSubgroupOptions = async (forceRefresh = false) => {
  subgroupsLoading.value = true;
  await subgroupService
    .getSubgroups(
      popupData.value?.groupId,
      popupData.value?.promotionId,
      popupData.value?.yearId,
      forceRefresh,
    )
    .then((subgroups: Group[]) => {
      subgroupOptions.value = Array.isArray(subgroups)
        ? subgroups.map((group: Group) => ({
            id: group.id,
            name: group.name,
          }))
        : [];
    })
    .catch((error: unknown) => {
      console.error('Erreur lors du chargement des sous-groupes:', error);
    });

  subgroupsLoading.value = false;
};

const selectedRoomsDetails = computed(() => {
  return selectedRoomIds.value.map((id) => {
    const option = roomOptions.value.find((room) => room.id === id);
    return option ? option : { id, name: `Salle ${id}` };
  });
});

const availableRoomOptions = computed(() => {
  return roomOptions.value.filter((room) => !selectedRoomIds.value.includes(room.id));
});

const slotTypesOptions = computed(() => {
  if (popupData.value?.subgroupId) return [courseTypeSchema.enum.TP, courseTypeSchema.enum.SAE];
  if (popupData.value?.groupId)
    return [courseTypeSchema.enum.TD, courseTypeSchema.enum.TP, courseTypeSchema.enum.SAE];

  return slotTypes;
});

const slotTypeIsSAE = computed(() => {
  return selectedType.value === courseTypeSchema.enum.SAE;
});

// Vue d'une promotion : un TD vise un groupe, un TP vise un sous-groupe
const groupOptionDisabled = computed(() => selectedType.value === courseTypeSchema.enum.TP);
const subgroupOptionDisabled = computed(() => selectedType.value === courseTypeSchema.enum.TD);

const selectedTypeChanged = () => {
  if (selectedType.value === courseTypeSchema.enum.CM) {
    groupOrSubgroupIdToAdd.value = '';
    subgroupIdToAdd.value = '';
  }

  if (selectedType.value === courseTypeSchema.enum.TD) {
    subgroupIdToAdd.value = '';
  }

  // Une sélection qui ne correspond plus au type serait envoyée sans être visible
  const selection = groupOrSubgroupIdToAdd.value;
  if (
    selection !== '' &&
    ((groupOptionDisabled.value && selection.isGroup) ||
      (subgroupOptionDisabled.value && !selection.isGroup))
  ) {
    groupOrSubgroupIdToAdd.value = '';
  }
};

const handleAddRoom = () => {
  selectedRoomIds.value = addPendingId(selectedRoomIds.value, roomIdToAdd.value);
  roomIdToAdd.value = '';
};

const removeRoom = (roomId: number) => {
  selectedRoomIds.value = selectedRoomIds.value.filter((id) => id !== roomId);
};

const selectedTeachersDetails = computed(() => {
  return selectedTeacherIds.value.map((id) => {
    const option = teacherOptions.value.find((teacher) => teacher.id === id);
    return option ? option : { id, name: `Prof ${id}` };
  });
});

const availableTeacherOptions = computed(() => {
  return teacherOptions.value.filter((teacher) => !selectedTeacherIds.value.includes(teacher.id));
});

const handleAddTeacher = () => {
  selectedTeacherIds.value = addPendingId(selectedTeacherIds.value, teacherIdToAdd.value);
  teacherIdToAdd.value = '';
};

const removeTeacher = (teacherId: number) => {
  selectedTeacherIds.value = selectedTeacherIds.value.filter((id) => id !== teacherId);
};

/** Enseignements des périodes suivies par la promotion (ceux sans période restent proposés). */
const promotionTeachings = computed(() => {
  const periodIds = new Set(periods.value.map((period) => period.id));
  return teachings.value.filter((teaching) => {
    // Sans liste de périodes, toLegacyTeaching range l'id de période dans `semester`
    const periodId = teaching.period?.id ?? teaching.semester ?? teaching.trimester;
    return periodId === null || periodIds.has(periodId);
  });
});

watch(
  showPopup,
  (visible) => {
    if (visible) {
      resetForm();
      void fetchTeachings();
      void fetchRoomOptions();
      void fetchTeacherOptions();
    }
  },
  { immediate: true },
);

watch(
  () => popupData.value?.promotionId,
  (promotionId) => {
    periods.value = [];
    groupAndSubgroupOptions.value = [];
    subgroupOptions.value = [];
    if (promotionId) fetchPeriods(promotionId);

    const groupId = popupData.value?.groupId;
    const subgroupId = popupData.value?.subgroupId;
    if (promotionId && !groupId && !subgroupId) void fetchGroupAndSubgroupOptions();
  },
  { immediate: true },
);

watch(
  () => popupData.value?.groupId,
  (groupId) => {
    groupAndSubgroupOptions.value = [];
    subgroupOptions.value = [];
    const subgroupId = popupData.value?.subgroupId;
    if (groupId && !subgroupId) void fetchSubgroupOptions();
  },
  { immediate: true },
);

// Sur la vue d'un sous-groupe, il n'y a pas de groupe ni de sous-groupe à choisir
watch(
  () => popupData.value?.subgroupId,
  () => {
    groupAndSubgroupOptions.value = [];
    subgroupOptions.value = [];
  },
  { immediate: true },
);

const closePopup = () => {
  if (hasChanges.value) {
    showConfirmation.value = true;
  } else {
    calendarStore.hideAddSlotPopup();
  }
};

const confirmClose = () => {
  showConfirmation.value = false;
  calendarStore.hideAddSlotPopup();
};

const cancelClose = () => {
  showConfirmation.value = false;
};

const canSubmit = computed(() => {
  return selectedTeachingId.value !== '' && duration.value > 0;
});

const showGroupAndSubgroupSelect = computed(() => {
  const hasOptions = groupAndSubgroupOptions.value.length > 0 || subgroupOptions.value.length > 0;
  const slotIsCM = selectedType.value === courseTypeSchema.enum.CM;
  const slotIsTD = selectedType.value === courseTypeSchema.enum.TD;
  const slotIsForGroup = Boolean(popupData.value?.groupId) && !popupData.value?.subgroupId;

  return hasOptions && !slotIsCM && !(slotIsTD && slotIsForGroup);
});

const createSlot = async () => {
  timeError.value = null;
  createSlotError.value = null;

  // Un enseignant ou une salle choisi dans la liste, sans clic sur « Ajouter », est pris en compte
  // (sauf l'enseignant d'un cours en autonomie : il n'en a pas).
  if (!isAutonomous.value) handleAddTeacher();
  handleAddRoom();

  if (!popupData.value) return;

  timeError.value = minutesError(duration.value);
  if (timeError.value || !canSubmit.value) return;

  const selection = groupOrSubgroupIdToAdd.value;
  const subgroupId =
    selection !== '' && !selection.isGroup
      ? selection.id
      : subgroupIdToAdd.value !== ''
        ? subgroupIdToAdd.value
        : (popupData.value.subgroupId ?? null);
  const groupId =
    selection !== '' && selection.isGroup
      ? selection.id
      : subgroupId === null
        ? (popupData.value.groupId ?? null)
        : null;

  try {
    const payload = {
      promotionId: popupData.value.promotionId,
      groupId: groupId,
      subgroupId: subgroupId,
      teachingId: selectedTeachingId.value,
      durationMinutes: duration.value,
      courseType: selectedType.value,
      isEvaluation: isEvaluation.value,
      isAutonomous: isAutonomous.value,
      isNeutralized: false,
      isReplaced: false,
      roomIds: selectedRoomIds.value,
      teacherIds: selectedTeacherIds.value,
      startTime: null,
      weekday: null,
    };

    await api.post(`/weeks/${popupData.value.weekId}/timetable-entries`, payload);

    calendarStore.hideAddSlotPopup();
    emit('slot-created');
  } catch (error: unknown) {
    console.error('Erreur lors de la création du créneau:', error);
    createSlotError.value = `Erreur: ${errorMessage(error)}`;
  }
};
</script>

<template>
  <Popup title="Ajouter un nouveau cours" :show="showPopup" @close="closePopup">
    <template #content>
      <form v-if="popupData" :id="formId" class="space-y-4" novalidate @submit.prevent="createSlot">
        <!-- Sélecteur de ressource -->
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Ressource</label>
          <TeachingSearchSelect
            v-model="selectedTeachingId"
            :teachings="promotionTeachings"
            :loading="teachingsLoading"
          />
          <p v-if="teachingsError" class="text-xs text-rose-600 mt-1">{{ teachingsError }}</p>
        </div>

        <!-- Sélectionner un groupe/sous-groupe -->
        <div v-if="showGroupAndSubgroupSelect" class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <label class="block text-sm font-medium text-gray-700"
              >{{ groupAndSubgroupOptions.length ? 'Groupe / Sous-groupe' : 'Sous-groupe' }}
            </label>
          </div>

          <div class="flex flex-col gap-2 w-full">
            <select
              v-if="groupAndSubgroupOptions.length"
              v-model="groupOrSubgroupIdToAdd"
              name="group_to_add"
              class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              :disabled="groupsAndSubgroupsLoading"
              :required="!slotTypeIsSAE"
            >
              <option value="" :disabled="!slotTypeIsSAE">
                {{
                  slotTypeIsSAE
                    ? 'Toute la promotion'
                    : groupsAndSubgroupsLoading
                      ? 'Chargement...'
                      : groupOptionDisabled
                        ? 'Sélectionner un sous-groupe'
                        : subgroupOptionDisabled
                          ? 'Sélectionner un groupe'
                          : 'Sélectionner un groupe/sous-groupe'
                }}
              </option>
              <template v-for="group in groupAndSubgroupOptions" :key="group.id">
                <option :value="{ id: group.id, isGroup: true }" :disabled="groupOptionDisabled">
                  {{ group.name }}
                </option>
                <option
                  v-for="subgroup in group.subgroup"
                  :key="subgroup.id"
                  :value="{ id: subgroup.id, isGroup: false }"
                  :disabled="subgroupOptionDisabled"
                >
                  {{ subgroup.name }}
                </option>
              </template>
            </select>
            <select
              v-if="subgroupOptions.length"
              v-model="subgroupIdToAdd"
              name="subgroup_to_add"
              class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              :disabled="subgroupsLoading"
              :required="!slotTypeIsSAE"
            >
              <option value="" :disabled="!slotTypeIsSAE">
                {{
                  slotTypeIsSAE
                    ? 'Tout le groupe'
                    : subgroupsLoading
                      ? 'Chargement...'
                      : 'Sélectionner un sous-groupe'
                }}
              </option>
              <option v-for="subgroup in subgroupOptions" :key="subgroup.id" :value="subgroup.id">
                {{ subgroup.name }}
              </option>
            </select>
          </div>
        </div>

        <!-- Type de cours -->
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Type de cours</label>
          <select
            v-model="selectedType"
            name="type"
            class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            @change="selectedTypeChanged()"
          >
            <option v-for="type in slotTypesOptions" :key="type" :value="type">
              {{ type }}
            </option>
          </select>
        </div>

        <!-- Professeurs -->
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <label class="block text-sm font-medium text-gray-700">Professeurs</label>
            <span class="text-xs text-gray-500"
              >{{ selectedTeacherIds.length }} sélectionné(s)</span
            >
          </div>

          <div class="flex flex-wrap gap-2">
            <div
              v-for="teacher in selectedTeachersDetails"
              :key="teacher.id"
              class="flex items-center gap-2 bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full text-sm"
            >
              <span>{{ teacher.name }}</span>
              <button
                type="button"
                class="text-emerald-600 hover:text-emerald-800"
                @click="removeTeacher(teacher.id)"
              >
                ✕
              </button>
            </div>
            <span v-if="!selectedTeacherIds.length" class="text-sm text-gray-500">
              {{
                isAutonomous
                  ? 'Aucun professeur sélectionné (cours en autonomie).'
                  : 'Aucun professeur sélectionné.'
              }}
            </span>
          </div>

          <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              v-model="teacherIdToAdd"
              name="teacher_to_add"
              class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              :disabled="teachersLoading || isAutonomous"
            >
              <option value="" disabled>
                {{
                  isAutonomous
                    ? 'Cours en autonomie (aucun professeur)'
                    : teachersLoading
                      ? 'Chargement...'
                      : 'Sélectionner un professeur'
                }}
              </option>
              <option
                v-for="teacher in availableTeacherOptions"
                :key="teacher.id"
                :value="teacher.id"
              >
                {{ teacher.name }}
              </option>
            </select>
            <button
              type="button"
              class="px-4 py-2 rounded-md bg-emerald-500 text-white text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="teacherIdToAdd === '' || isAutonomous"
              @click="handleAddTeacher"
            >
              Ajouter
            </button>
          </div>
          <p class="text-xs text-gray-500">
            {{
              isAutonomous
                ? "Ce cours est en autonomie : aucun enseignant n'est assigné."
                : 'Sélectionnez un enseignant pour ce créneau.'
            }}
          </p>
          <p v-if="teachersError" class="text-xs text-rose-600">{{ teachersError }}</p>
        </div>

        <!-- Salles -->
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <label class="block text-sm font-medium text-gray-700">Salles</label>
            <span class="text-xs text-gray-500">{{ selectedRoomIds.length }} assignée(s)</span>
          </div>

          <div class="flex flex-wrap gap-2">
            <div
              v-for="room in selectedRoomsDetails"
              :key="room.id"
              class="flex items-center gap-2 bg-blue-50 text-blue-800 px-3 py-1 rounded-full text-sm"
            >
              <span>{{ room.name }}</span>
              <button
                type="button"
                class="text-blue-600 hover:text-blue-800"
                @click="removeRoom(room.id)"
              >
                ✕
              </button>
            </div>
            <span v-if="!selectedRoomIds.length" class="text-sm text-gray-500"
              >Aucune salle sélectionnée.</span
            >
          </div>

          <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              v-model="roomIdToAdd"
              name="room_to_add"
              class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              :disabled="roomsLoading"
            >
              <option value="" disabled>
                {{ roomsLoading ? 'Chargement...' : 'Sélectionner une salle' }}
              </option>
              <option v-for="room in availableRoomOptions" :key="room.id" :value="room.id">
                {{ room.name }}
              </option>
            </select>
            <button
              type="button"
              class="px-4 py-2 rounded-md bg-blue-500 text-white text-sm disabled:opacity-50"
              :disabled="roomIdToAdd === ''"
              @click="handleAddRoom"
            >
              Ajouter
            </button>
          </div>
          <p v-if="roomsError" class="text-xs text-rose-600">{{ roomsError }}</p>
        </div>

        <!-- Durée en minutes -->
        <div>
          <label :for="durationId" class="block text-sm font-medium text-gray-700 mb-1"
            >Durée (en minutes)</label
          >
          <input
            :id="durationId"
            v-model.number="duration"
            type="number"
            name="duration"
            :aria-invalid="timeError ? 'true' : undefined"
            :aria-describedby="timeError ? `${durationId}-erreur` : undefined"
            min="30"
            step="30"
            placeholder="ex : 60"
            class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
          />
          <p v-if="timeError" :id="`${durationId}-erreur`" class="text-xs text-rose-600">
            {{ timeError }}
          </p>
        </div>

        <!-- Évaluation -->
        <div class="flex items-center gap-2">
          <input
            id="isEvaluationAdd"
            v-model="isEvaluation"
            type="checkbox"
            name="is_evaluation"
            class="rounded border-gray-300 text-emerald-600 shadow-sm focus:border-emerald-300 focus:ring focus:ring-emerald-200 focus:ring-opacity-50"
          />
          <label for="isEvaluationAdd" class="text-sm font-medium text-gray-700 select-none"
            >Est une évaluation</label
          >
        </div>

        <!-- Autonomie -->
        <div class="flex items-center gap-2">
          <input
            id="isAutonomousAdd"
            v-model="isAutonomous"
            type="checkbox"
            name="is_autonomous"
            :disabled="isEvaluation"
            class="rounded border-gray-300 text-emerald-600 shadow-sm focus:border-emerald-300 focus:ring focus:ring-emerald-200 focus:ring-opacity-50 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <label
            for="isAutonomousAdd"
            :class="[
              'text-sm font-medium select-none',
              isEvaluation ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 cursor-pointer',
            ]"
          >
            Autoriser un cours en autonomie
          </label>
        </div>

        <!-- Info zone d'attente -->
        <div class="p-3 bg-amber-50 rounded-md border border-amber-200">
          <p class="text-sm text-amber-800">
            <span class="font-medium">ℹ️ Info :</span> Le cours sera ajouté en zone d'attente. Vous
            pourrez ensuite le glisser-déposer sur l'emploi du temps.
          </p>
        </div>
      </form>
    </template>

    <template #footer>
      <p v-if="createSlotError" class="text-xs text-rose-600 pb-3">{{ createSlotError }}</p>
      <button
        type="submit"
        :form="formId"
        :disabled="!canSubmit"
        :class="[
          'w-full py-3 px-4 rounded-lg transition-colors',
          canSubmit
            ? 'bg-emerald-500 text-white hover:bg-emerald-600'
            : 'bg-gray-300 text-gray-500 cursor-not-allowed',
        ]"
      >
        Ajouter en zone d'attente
      </button>
    </template>
  </Popup>

  <CloseWithoutSaveConfirmationPopup
    :show="showConfirmation"
    @close="confirmClose"
    @cancel="cancelClose"
  />
</template>
