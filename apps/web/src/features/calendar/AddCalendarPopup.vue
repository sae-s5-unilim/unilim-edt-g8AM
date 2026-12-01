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
import {
  groupName,
  repeatSiblings,
  repeatSummary as summarizeTargets,
  repeatTargets,
} from '@/features/calendar/repeatTargets';
import type { Calendar } from '@/types/models/calendars';

const calendarStore = useCalendarStore();
const showPopup = computed(() => calendarStore.showingAddCalendarPopup);
const popupData = computed(() => calendarStore.addCalendarPopupData);

const formId = useId();
const hoursId = useId();
const repeatId = useId();
const emit = defineEmits<{
  /** Créneaux créés ; `error` dit pourquoi l'ajout s'est arrêté avant la fin, s'il l'a fait. */
  (
    event: 'slots-created',
    result: { createdIds: number[]; planned: number; error: string | null },
  ): void;
}>();

const props = withDefaults(
  defineProps<{
    teaching: Teaching;
    /** Semaines du calendrier affiché : celles où l'ajout peut se répéter. */
    weeks?: Calendar;
  }>(),
  { weeks: () => [] },
);

// « Répéter » : la même saisie jusqu'à une semaine, pour plusieurs publics du même type.
const repeatUntilWeekId = ref<number | null>(popupData.value?.weekData.id ?? null);
const repeatGroupIds = ref<number[]>(popupData.value ? [popupData.value.groupData.id] : []);

const repeatWeeks = computed(() => {
  const start = props.weeks.findIndex((week) => week.id === popupData.value?.weekData.id);
  return start === -1 ? [] : props.weeks.slice(start);
});

const repeatGroups = computed(() =>
  popupData.value ? repeatSiblings(popupData.value.weekData, popupData.value.groupData) : [],
);

const toggleRepeatGroup = (id: number) => {
  repeatGroupIds.value = repeatGroupIds.value.includes(id)
    ? repeatGroupIds.value.filter((groupId) => groupId !== id)
    : [...repeatGroupIds.value, id];
};

const targets = computed(() => {
  const data = popupData.value;
  if (!data) return [];
  const until = repeatUntilWeekId.value ?? data.weekData.id;
  if (props.weeks.length === 0) return [{ weekData: data.weekData, groupData: data.groupData }];
  return repeatTargets(props.weeks, data.weekData.id, until, data.type, repeatGroupIds.value);
});

const repeatSummary = computed(() => {
  const data = popupData.value;
  if (!data) return '';
  return summarizeTargets(targets.value, { weekId: data.weekData.id, groupId: data.groupData.id });
});

// Envoi en cours : le bouton est désactivé et un second envoi est ignoré, sinon le lot repart et
// crée des créneaux en double.
const submitting = ref(false);
const sentCount = ref(0);
const sendingTotal = ref(0);

const submitLabel = computed(() => {
  if (submitting.value) {
    return sendingTotal.value > 1 ? `Ajout… ${sentCount.value}/${sendingTotal.value}` : 'Ajout…';
  }
  return targets.value.length > 1 ? `Ajouter ${targets.value.length} créneaux` : 'Ajouter';
});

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
    targets.value.length > 1 ||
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
  if (!popupData.value || submitting.value) return;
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

    const data = popupData.value;
    if (!data) return;
    const planned = targets.value;
    if (planned.length === 0) {
      teachersError.value = 'Choisissez au moins un public.';
      return;
    }

    // Un appel par créneau, dans l'ordre : si l'un échoue, ceux déjà créés restent et le message
    // le dit, avec « Annuler » pour les retirer.
    submitting.value = true;
    sentCount.value = 0;
    sendingTotal.value = planned.length;
    const createdIds: number[] = [];
    let failure: string | null = null;
    for (const target of planned) {
      try {
        const { data: created } = await api.post<{ id: number }>(
          `/slots`,
          buildSlotPayload({
            weekId: target.weekData.id,
            teachingId: props.teaching.id,
            type: data.type,
            groupData: target.groupData,
            hours: parsedHours,
            teacherIds: selectedTeacherIds.value,
            isNeutralized: neutralized.value,
            ...extraTime,
            isAutonomous: autonomous.value,
            isReplaced: replaced.value,
          }),
        );
        createdIds.push(created.id);
        sentCount.value = createdIds.length;
      } catch (error) {
        if (createdIds.length === 0) throw error;
        failure = `${groupName(target.groupData)}, S ${target.weekData.week} : ${errorMessage(error)}`;
        break;
      }
    }

    calendarStore.rememberTeachers(selectedTeacherIds.value);
    calendarStore.hideAddCalendarPopup();
    emit('slots-created', { createdIds, planned: planned.length, error: failure });
  } catch (error) {
    console.error('Erreur lors de la sauvegarde:', error);
    saveError.value = errorMessage(error);
  } finally {
    submitting.value = false;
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

        <!-- Répéter -->
        <div
          v-if="repeatWeeks.length > 1 || repeatGroups.length > 1"
          class="space-y-2 rounded-ctl border border-slate-200 bg-slate-50 p-3"
          role="group"
          :aria-labelledby="`${repeatId}-titre`"
        >
          <span :id="`${repeatId}-titre`" class="block text-sm font-semibold text-gray-700">
            Répéter
          </span>
          <div v-if="repeatWeeks.length > 1" class="flex flex-wrap items-center gap-2 text-sm">
            <label :for="`${repeatId}-semaine`" class="text-gray-700">
              De S {{ popupData?.weekData.week }} jusqu'à
            </label>
            <select
              :id="`${repeatId}-semaine`"
              v-model="repeatUntilWeekId"
              class="h-9 rounded-ctl border border-gray-300 bg-white pl-2 pr-8"
            >
              <option v-for="week in repeatWeeks" :key="week.id" :value="week.id">
                S {{ week.week }}
              </option>
            </select>
          </div>
          <div
            v-if="repeatGroups.length > 1"
            class="flex flex-wrap items-center gap-1.5 text-sm"
            role="group"
            :aria-labelledby="`${repeatId}-pour`"
          >
            <span :id="`${repeatId}-pour`" class="mr-1 text-gray-700">Pour</span>
            <button
              v-for="group in repeatGroups"
              :key="group.id"
              type="button"
              :aria-pressed="repeatGroupIds.includes(group.id)"
              :class="[
                'h-7 rounded-full border px-2.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500',
                repeatGroupIds.includes(group.id)
                  ? 'border-brand-line bg-brand text-brand-ink'
                  : 'border-slate-300 bg-white text-ink hover:bg-slate-100',
              ]"
              @click="toggleRepeatGroup(group.id)"
            >
              {{ groupName(group) }}
            </button>
          </div>
          <p class="text-xs text-gray-600" aria-live="polite">{{ repeatSummary }}</p>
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
      <button
        type="submit"
        :form="formId"
        :disabled="submitting || !slotDuration || targets.length === 0"
        :aria-busy="submitting ? 'true' : undefined"
        class="btn btn-success w-full"
      >
        {{ submitLabel }}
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
