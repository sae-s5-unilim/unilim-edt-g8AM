<script setup lang="ts">
import { ref, computed, watch, useId } from 'vue';
import type { TeachingPlanning } from '@unilim-edt/shared';
import Popup from '@/ui/popup/Popup.vue';
import RemovableChips from './RemovableChips.vue';
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import { useCalendarStore } from '@/stores/calendar';
import { api, errorMessage } from '@/api/client';
import TeacherSearchSelect from '@/features/calendar/TeacherSearchSelect.vue';
import type { TeacherOption } from '@/features/calendar/teacherPicker';
import { hoursError } from '@/features/calendar/durationError';
import { useTeacherService } from '@/services/teacherService';
import { Teaching } from '@/types/models/teachings';
import { buildSlotPayload } from '@/features/calendar/slotPayload';
import ExtraTimeField from '@/features/calendar/ExtraTimeField.vue';
import { minutesFromHours } from '@/features/calendar/extraTime';
import { erreurTiersTemps } from '@unilim-edt/shared';

const calendarStore = useCalendarStore();
const showPopup = computed(() => calendarStore.showingAddCalendarPopup);
const popupData = computed(() => calendarStore.addCalendarPopupData);

const formId = useId();
const hoursId = useId();
const emit = defineEmits<{
  (event: 'slot-created'): void;
}>();

const props = defineProps<{
  teaching: Teaching;
}>();

const initialState = {
  replacementProfessor: '',
  hours: '',
  evaluation: false,
  autonomous: false,
  replaced: false,
  neutralized: false,
};

const replacementProfessor = ref(initialState.replacementProfessor);
const slotDuration = ref(initialState.hours);
const evaluation = ref(initialState.evaluation);
const extraTimeIncluded = ref(true);
const extraTimeMinutes = ref<number | null>(null);
const durationMinutes = computed(() => minutesFromHours(slotDuration.value));
const autonomous = ref(initialState.autonomous);
const replaced = ref(initialState.replaced);
const neutralized = ref(initialState.neutralized);

watch(evaluation, (newVal) => {
  if (newVal) {
    autonomous.value = false;
  }
});

const previousTeacherIdsBeforeAutonomous = ref<number[]>([]);

watch(autonomous, (newVal) => {
  if (newVal) {
    evaluation.value = false;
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
const showConfirmation = ref(false);
const teacherOptions = ref<TeacherOption[]>([]);
const teachersLoading = ref(false);
const teachersError = ref<string | null>(null);
// Erreur renvoyée par l'API à l'enregistrement, affichée près des boutons
const saveError = ref<string | null>(null);
const teachersLoaded = ref(false);
const loadedYearId = ref<number | null>(null);
const teachingYearId = ref<number | null>(
  props.teaching?.year_id ?? props.teaching?.year?.id ?? null,
);
const selectedTeacherIds = ref<number[]>([]);
const initialTeacherIds = ref<number[]>([]);

const timeError = ref<string | null>(null);

const resolveTeachingYearId = async (): Promise<number | null> => {
  if (teachingYearId.value) {
    return teachingYearId.value;
  }

  if (!props.teaching?.id) {
    return null;
  }

  try {
    // Prévisionnel d'un enseignement : axe « Calendrier et EDT » (501 pour l'instant).
    const { data } = await api.get<TeachingPlanning>(`/teachings/${props.teaching.id}/planning`);
    const resolvedYearId = data.year?.id ?? null;
    if (resolvedYearId) {
      teachingYearId.value = resolvedYearId;
      return resolvedYearId;
    }
  } catch (error) {
    console.error("Erreur lors de la récupération de l'année de l'enseignement:", error);
    teachersError.value = "Impossible de déterminer l'année associée à cet enseignement.";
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

  teachersError.value = '';
  try {
    teachersLoading.value = true;
    teachersError.value = null;
    const data = await useTeacherService().getTeachers(yearId);
    teacherOptions.value = Array.isArray(data)
      ? data.map((teacher) => ({
          id: teacher.id,
          name:
            `${teacher.firstname ?? ''} ${teacher.lastname ?? ''}`.trim() ||
            teacher.name ||
            `Prof ${teacher.id}`,
          code: teacher.code ?? teacher.acronym ?? null,
        }))
      : [];
    teachersLoaded.value = true;
    loadedYearId.value = yearId;
  } catch (error) {
    console.error('Erreur lors du chargement des enseignants:', error);
    teachersError.value = 'Impossible de charger la liste des enseignants.';
  } finally {
    teachersLoading.value = false;
  }
};

watch(
  () => props.teaching?.id,
  () => {
    teachingYearId.value = props.teaching?.year_id ?? props.teaching?.year?.id ?? null;
    teachersLoaded.value = false;
    loadedYearId.value = null;
    teacherOptions.value = [];
    if (showPopup.value) {
      void fetchTeacherOptions();
    }
  },
);

const syncTeacherSelection = (ids: number[]) => {
  selectedTeacherIds.value = [...ids];
  initialTeacherIds.value = [...ids];
};

// Reprend les enseignants déjà choisis à l'ouverture de la fenêtre.
watch(
  popupData,
  (newData) => {
    const ids = newData?.teacherIds ?? [];
    syncTeacherSelection(ids);
  },
  { immediate: true },
);

watch(
  selectedTeacherIds,
  (ids) => {
    if (calendarStore.addCalendarPopupData) {
      calendarStore.addCalendarPopupData.teacherIds = [...ids];
    }
  },
  { deep: true },
);

watch(
  showPopup,
  (visible) => {
    if (visible) {
      void fetchTeacherOptions();
    }
  },
  { immediate: true },
);

const selectedTeachersDetails = computed(() => {
  return selectedTeacherIds.value.map((id) => {
    const option = teacherOptions.value.find((teacher) => teacher.id === id);
    if (option) {
      return option;
    }
    return { id, name: `Prof ${id}` };
  });
});

const addTeacher = (teacherId: number) => {
  if (!selectedTeacherIds.value.includes(teacherId)) {
    selectedTeacherIds.value = [...selectedTeacherIds.value, teacherId];
  }
};

const removeTeacher = (teacherId: number) => {
  selectedTeacherIds.value = selectedTeacherIds.value.filter((id) => id !== teacherId);
};

const hasChanges = computed(() => {
  return (
    replacementProfessor.value !== initialState.replacementProfessor ||
    slotDuration.value !== initialState.hours ||
    evaluation.value !== initialState.evaluation ||
    !extraTimeIncluded.value ||
    extraTimeMinutes.value !== null ||
    replaced.value !== initialState.replaced ||
    neutralized.value !== initialState.neutralized ||
    selectedTeacherIds.value.length !== initialTeacherIds.value.length ||
    selectedTeacherIds.value.some((id, index) => id !== initialTeacherIds.value[index])
  );
});

const confirmClose = () => {
  showConfirmation.value = false;
  calendarStore.hideAddCalendarPopup();
};

const cancelClose = () => {
  showConfirmation.value = false;
};

const closePopup = () => {
  if (hasChanges.value) {
    showConfirmation.value = true;
  } else {
    calendarStore.hideAddCalendarPopup();
  }
};

const modifyCalendar = async () => {
  if (!popupData.value) return;
  teachersError.value = '';
  saveError.value = null;
  try {
    timeError.value = hoursError(slotDuration.value);
    if (timeError.value) return;
    const parsedHours = Number.parseFloat(slotDuration.value);
    const extraTime = {
      isEvaluation: evaluation.value,
      isExtraTimeIncluded: extraTimeIncluded.value,
      extraTimeMinutes: extraTimeMinutes.value,
    };
    if (erreurTiersTemps(durationMinutes.value, extraTime)) return;

    if (!autonomous.value && !selectedTeacherIds.value.length) {
      console.error('Aucun enseignant sélectionné pour le créneau.');
      teachersError.value = "Aucun enseignant n'a été sélectionné";
      return;
    }

    const content = buildSlotPayload({
      weekId: popupData.value.weekData.id,
      teachingId: props.teaching.id,
      type: popupData.value.type,
      groupData: popupData.value.groupData,
      hours: parsedHours,
      teacherIds: selectedTeacherIds.value,
      isNeutralized: neutralized.value,
      ...extraTime,
      isAutonomous: autonomous.value,
      isReplaced: replaced.value,
    });

    await api.post(`/slots`, content);

    calendarStore.rememberTeachers(selectedTeacherIds.value);
    calendarStore.hideAddCalendarPopup();
    emit('slot-created');
  } catch (error) {
    console.error('Erreur lors de la sauvegarde:', error);
    saveError.value = errorMessage(error);
  }
};
</script>

<template>
  <Popup title="Ajout d'un horaire" :show="showPopup" @close="closePopup">
    <template #content>
      <form :id="formId" class="space-y-4" novalidate @submit.prevent="modifyCalendar">
        <!-- Professeurs -->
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
            v-if="!autonomous"
            :items="selectedTeachersDetails"
            empty-text="Aucun professeur sélectionné."
            @remove="removeTeacher"
          />

          <TeacherSearchSelect
            v-if="!autonomous"
            :input-id="`${formId}-teacher`"
            :options="teacherOptions"
            :excluded-ids="selectedTeacherIds"
            :recent-ids="calendarStore.recentTeacherIds"
            :disabled="autonomous"
            :loading="teachersLoading"
            @pick="addTeacher"
          />
          <p class="text-xs text-gray-500">
            {{
              autonomous
                ? "Ce cours est en autonomie : aucun enseignant n'est assigné."
                : 'Cherchez un professeur par son nom ou ses initiales ; on peut en ajouter plusieurs.'
            }}
          </p>
          <p v-if="teachersError" class="text-xs text-rose-600">{{ teachersError }}</p>
        </div>

        <!-- Heures -->
        <div>
          <label :for="hoursId" class="block text-base font-medium text-gray-700 mb-1"
            >Heures</label
          >
          <input
            :id="hoursId"
            v-model="slotDuration"
            type="number"
            name="duration"
            :aria-invalid="timeError ? 'true' : undefined"
            :aria-describedby="timeError ? `${hoursId}-erreur` : undefined"
            min="0.5"
            step="0.5"
            placeholder="ex : 10.5"
            class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
          />
          <p v-if="timeError" :id="`${hoursId}-erreur`" class="text-xs text-rose-600">
            {{ timeError }}
          </p>
        </div>

        <!-- Checkboxes -->
        <div class="space-y-3">
          <label class="flex items-center space-x-3">
            <input
              v-model="evaluation"
              type="checkbox"
              name="is_evaluation"
              class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <span class="text-base text-gray-700">Évaluation</span>
          </label>
          <ExtraTimeField
            v-if="evaluation"
            v-model:included="extraTimeIncluded"
            v-model:minutes="extraTimeMinutes"
            :duration-minutes="durationMinutes"
            class="ml-8"
          />

          <label class="flex items-center space-x-3">
            <input
              v-model="autonomous"
              type="checkbox"
              name="is_autonomous"
              class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <span class="text-base text-gray-700 cursor-pointer">
              Autoriser un cours en autonomie
            </span>
          </label>

          <label class="flex items-center space-x-3">
            <input
              v-model="replaced"
              type="checkbox"
              name="is_replaced"
              class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <span class="text-base text-gray-700">Remplacé</span>
          </label>

          <label class="flex items-center space-x-3">
            <input
              v-model="neutralized"
              type="checkbox"
              name="is_neutralized"
              class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <span class="text-base text-gray-700">Neutralisé</span>
          </label>
        </div>
      </form>
    </template>

    <template #footer>
      <p v-if="saveError" role="alert" class="mb-2 text-xs text-rose-600">{{ saveError }}</p>
      <button type="submit" :form="formId" :disabled="!slotDuration" class="btn btn-success w-full">
        Ajouter
      </button>
    </template>
  </Popup>

  <CloseWithoutSaveConfirmationPopup
    :show="showConfirmation"
    @close="confirmClose"
    @cancel="cancelClose"
  />
</template>

<style scoped>
.bg-primary-600 {
  @apply bg-emerald-600;
}

.text-primary-600 {
  @apply text-emerald-600;
}

.focus\:ring-primary-500:focus {
  @apply ring-emerald-500;
}

.focus\:border-primary-500:focus {
  @apply border-emerald-500;
}
</style>
