<script setup lang="ts">
import { ref, computed, watch, useId } from 'vue';
import Popup from '@/ui/popup/Popup.vue';
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import { useCalendarStore } from '@/stores/calendar';
import { api } from '@/api/client';
import { addPendingId } from '@/features/calendar/pendingSelection';
import { hoursError } from '@/features/calendar/durationError';
import { useTeacherService } from '@/services/teacherService';
import { Teaching } from '@/types/models/teachings';
import { SlotType } from '@/types/models/calendars';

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
const teacherOptions = ref<Array<{ id: number; name: string }>>([]);
const teachersLoading = ref(false);
const teachersError = ref<string | null>(null);
const teachersLoaded = ref(false);
const loadedYearId = ref<number | null>(null);
const teachingYearId = ref<number | null>(
  props.teaching?.year_id ?? props.teaching?.year?.id ?? null,
);
const selectedTeacherIds = ref<number[]>([]);
const initialTeacherIds = ref<number[]>([]);
const teacherIdToAdd = ref<number | ''>('');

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
    const { data } = await api.get(`/teachings/${props.teaching.id}/planning`);
    const resolvedYearId = data?.year?.id ?? data?.year_id ?? null;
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
      ? data.map((teacher: any) => ({
          id: teacher.id,
          name:
            `${teacher.firstname ?? ''} ${teacher.lastname ?? ''}`.trim() ||
            teacher.name ||
            `Prof ${teacher.id}`,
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

// Mettre à jour les données quand un enseignant est déposé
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
    } else {
      teacherIdToAdd.value = '';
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
    const fallbackName = JSON.parse(localStorage.getItem('lastTeacherDrag') || '{}');
    if (fallbackName?.id === id) {
      return { id, name: fallbackName.name ?? `Prof ${id}` };
    }
    return { id, name: `Prof ${id}` };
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

const hasChanges = computed(() => {
  return (
    replacementProfessor.value !== initialState.replacementProfessor ||
    slotDuration.value !== initialState.hours ||
    evaluation.value !== initialState.evaluation ||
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
  // Un enseignant choisi dans la liste, sans clic sur « Ajouter », est pris en compte, sauf pour
  // un cours en autonomie : il n'a pas d'enseignant.
  if (!autonomous.value) handleAddTeacher();
  teachersError.value = '';
  try {
    timeError.value = hoursError(slotDuration.value);
    if (timeError.value) return;
    const parsedDuration = parseFloat(slotDuration.value) * 60;

    if (!autonomous.value && !selectedTeacherIds.value.length) {
      console.error('Aucun enseignant sélectionné pour le créneau.');
      teachersError.value = "Aucun enseignant n'a été sélectionné";
      return;
    }

    const content = {
      weekId: popupData.value.weekData.id,
      teachingId: props.teaching.id,
      courseType: popupData.value.type,
      durationMinutes: parsedDuration,
      promotionId:
        popupData.value.type == SlotType.CM ? popupData.value.groupData.promotionId : null,
      groupId: popupData.value.type == SlotType.TD ? popupData.value.groupData.id : null,
      subgroupId: popupData.value.type == SlotType.TP ? popupData.value.groupData.id : null,
      teacherIds: selectedTeacherIds.value,
      substituteTeacherId: null, // TODO
      isNeutralized: neutralized.value,
      isEvaluation: evaluation.value,
      isAutonomous: autonomous.value,
      isReplaced: replaced.value,
    };

    await api.post(`/slots`, content);

    calendarStore.hideAddCalendarPopup();
    emit('slot-created');
  } catch (error) {
    console.error('Erreur lors de la sauvegarde:', error);
    teachersError.value = "Une erreur est survenue lors de l'enregistrement";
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
                autonomous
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
              :disabled="teachersLoading || autonomous"
            >
              <option value="" disabled>
                {{
                  autonomous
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
              :disabled="teacherIdToAdd === '' || autonomous"
              @click="handleAddTeacher"
            >
              Ajouter
            </button>
          </div>
          <p class="text-xs text-gray-500">
            {{
              autonomous
                ? "Ce cours est en autonomie : aucun enseignant n'est assigné."
                : 'Glissez-déposez un enseignant ou utilisez la liste ci-dessus pour en ajouter un second.'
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

          <label class="flex items-center space-x-3">
            <input
              v-model="autonomous"
              type="checkbox"
              name="is_autonomous"
              :disabled="evaluation"
              class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <span
              :class="[
                'text-base',
                evaluation ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 cursor-pointer',
              ]"
            >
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
      <button
        type="submit"
        :form="formId"
        :disabled="!slotDuration"
        :class="[
          'w-full py-3 px-4 rounded-lg transition-colors',
          slotDuration
            ? 'bg-emerald-500 text-white hover:bg-emerald-600'
            : 'bg-gray-300 text-gray-500 cursor-not-allowed',
        ]"
      >
        Valider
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
