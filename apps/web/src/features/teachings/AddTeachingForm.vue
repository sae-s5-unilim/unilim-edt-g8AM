<script setup lang="ts">
import FormField from '@/ui/form/FormField.vue';
import FormSection from '@/ui/form/FormSection.vue';
import FormActions from '@/ui/form/FormActions.vue';
import MultiSelectCheckboxGrid from '@/ui/form/MultiSelectCheckboxGrid.vue';
import FormMCCCTable from '@/features/teachings/FormMCCCTable.vue';
import FormButton from '@/ui/FormButton.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { Teaching, MCCCFormInput } from '@/types/models/teachings';
import { Period, PeriodType } from '@/types/models/periods';
import { FormInputType, SelectOption } from '@/types/models/utils';
import { reactive, ref, watch, computed, onMounted } from 'vue';
import { errorMessage as apiErrorMessage } from '@/api/client';
import { getSlotTypes } from '@/services/displayService';
import { useRoomService } from '@/services/roomService';
import { useTeachingService } from '@/services/teachingService';
import { MESSAGES } from '@/constants';
import { promotionOfChoice, withWholeYearOptions } from '@/features/teachings/teachingPeriods';
import { usePromotionService } from '@/services/groups/promotionService';
import type { Promotion } from '@/types/models/groups';
import { useErrorMessage } from '@/composables/useErrorMessage';
import { Room } from '@/types/models/rooms';
import { SlotTypeModel } from '@/types/models/slotTypes';

const props = defineProps<{
  yearId: number;
  periods: Period[];
  periodsType: PeriodType;
}>();

const emit = defineEmits(['successfullyAdded', 'edited']);

// Le formulaire ne porte pas de `title` : il est dérivé de `name` au moment de l'envoi.
const teaching = reactive<Omit<Teaching, 'title'>>({
  id: 0,
  name: '',
  apogee_code: '',
  initial_cm: 0,
  initial_td: 0,
  initial_tp: 0,
  continuing_cm: 0,
  continuing_td: 0,
  continuing_tp: 0,
  semester: null,
  trimester: null,
  period: undefined,
  promotion_id: null,
  cm_requires_computers: false,
  td_requires_computers: false,
  tp_requires_computers: true,
});

const selectedPeriodId = ref<number | string | null>(null);
const hasSyncedPeriodOnce = ref(false);

const nameError = ref<string | undefined>();
const apogeeCodeError = ref<string | undefined>();
const periodError = ref<string | undefined>();

const { errorMessage, setError, resetError } = useErrorMessage();

type SlotTypeSelection = {
  type: SlotTypeModel;
  selectedRoomIds: number[];
};

const rooms = ref<Room[]>([]);
const slotTypes = ref<SlotTypeModel[]>([]);
const slotTypeSelections = ref<SlotTypeSelection[]>([]);
const roomOptions = computed(() =>
  rooms.value.map((room) => ({
    id: room.id,
    label: room.name,
  })),
);
const isLoadingRoomAssignments = ref<boolean>(false);
const roomAssignmentsError = ref<string | undefined>();

const extractErrorMessage = (error: unknown): string => {
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object' && 'isAxiosError' in error) {
    return apiErrorMessage(error);
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return MESSAGES.DEFAULT_ERROR_MESSAGE;
};

type PeriodWithOptionalNumber = Period & { number?: string | number };

const semesterOptions = computed<SelectOption[]>(() => {
  if (!props.periods?.length) {
    return [];
  }

  const labelPrefix =
    props.periodsType === PeriodType.SEMESTER
      ? 'Semestre'
      : props.periodsType === PeriodType.TRIMESTER
        ? 'Trimestre'
        : '';

  return props.periods.map((period) => {
    const extendedPeriod = period as PeriodWithOptionalNumber;
    const maybeNumber = extendedPeriod.number;
    const fallbackLabel = period.name;

    const label =
      labelPrefix && maybeNumber !== undefined && maybeNumber !== null
        ? `${labelPrefix} ${maybeNumber}`.trim()
        : fallbackLabel;

    return {
      value: period.id,
      label: String(label),
    };
  });
});

const promotions = ref<Promotion[]>([]);
const promotionsLoaded = ref(false);
/** Semestres, puis « BUT1 · toute l'année » pour chaque promotion de l'année. */
const periodsOptions = computed(() =>
  withWholeYearOptions(semesterOptions.value, props.periodsType, promotions.value),
);

const fetchPromotions = async (yearId: number | undefined) => {
  try {
    promotions.value =
      yearId === undefined ? [] : await usePromotionService().getPromotions(yearId);
  } catch {
    promotions.value = [];
  } finally {
    promotionsLoaded.value = true;
  }
};

watch(
  periodsOptions,
  (options) => {
    if (!options.length) {
      selectedPeriodId.value = null;
      teaching.period = undefined;
      teaching.semester = null;
      teaching.trimester = null;
      return;
    }

    const currentId = selectedPeriodId.value;
    const hasCurrentSelection = options.some((option) => option.value === currentId);
    // Les promotions arrivent après les semestres : garder « toute l'année » en les attendant.
    const waitsForPromotions = promotionOfChoice(currentId) !== null && !promotionsLoaded.value;

    if (!hasCurrentSelection && !waitsForPromotions) {
      selectedPeriodId.value = options[0].value ?? null;
    }
  },
  { immediate: true },
);

watch(
  selectedPeriodId,
  (periodId) => {
    if (periodId === null) {
      teaching.promotion_id = null;
      teaching.period = undefined;
      teaching.semester = null;
      teaching.trimester = null;
      return;
    }

    const promotionId = promotionOfChoice(periodId);
    teaching.promotion_id = promotionId;
    const period =
      promotionId === null
        ? props.periods.find((candidate) => candidate.id === periodId)
        : undefined;
    teaching.period = period;

    if (props.periodsType === PeriodType.SEMESTER) {
      teaching.semester = period?.id ?? null;
      teaching.trimester = null;
    } else if (props.periodsType === PeriodType.TRIMESTER) {
      teaching.trimester = period?.id ?? null;
      teaching.semester = null;
    } else {
      teaching.semester = null;
      teaching.trimester = null;
    }

    periodError.value = undefined;

    if (hasSyncedPeriodOnce.value) {
      emit('edited');
    } else {
      hasSyncedPeriodOnce.value = true;
    }
  },
  { immediate: true },
);

watch(
  () => teaching.name,
  () => {
    nameError.value = undefined;
    emit('edited');
  },
);

watch(
  () => teaching.apogee_code,
  () => {
    apogeeCodeError.value = undefined;
    emit('edited');
  },
);

const updateMcccFormInput = (value: MCCCFormInput) => {
  Object.assign(teaching, value);
  emit('edited');
};

const fetchRooms = async () => {
  try {
    const response = { data: await useRoomService().getRooms() };
    rooms.value = response.data.slice().sort((a, b) => a.name.localeCompare(b.name));
  } catch (error: unknown) {
    rooms.value = [];
    roomAssignmentsError.value = extractErrorMessage(error);
  }
};

const fetchSlotTypes = async () => {
  try {
    const response = { data: await getSlotTypes() };
    slotTypes.value = (response.data as SlotTypeModel[]).slice().sort((a, b) => a.order - b.order);
    slotTypeSelections.value = slotTypes.value.map((type) => ({
      type,
      selectedRoomIds: [],
    }));
  } catch (error: unknown) {
    slotTypes.value = [];
    roomAssignmentsError.value = extractErrorMessage(error);
  }
};

const handleRoomSelectionChange = () => {
  emit('edited');
};

const syncRoomAssignments = async (teachingId: number) => {
  try {
    await useTeachingService().setRoomAssignments(teachingId, slotTypeSelections.value);
  } catch (error: unknown) {
    const message = extractErrorMessage(error);
    roomAssignmentsError.value = message;
    throw new Error(message, { cause: error });
  }
};

const handleAdd = async () => {
  if (teaching.name.trim() === '') {
    nameError.value = MESSAGES.EMPTY_TEACHING_NAME_ERROR_MESSAGE;
  }
  if (teaching.apogee_code.trim() === '') {
    apogeeCodeError.value = MESSAGES.EMPTY_APOGEE_CODE_ERROR_MESSAGE;
  }
  if (!teaching.period && teaching.promotion_id == null) {
    periodError.value = MESSAGES.EMPTY_PERIOD_ERROR_MESSAGE;
  }
  if (nameError.value || apogeeCodeError.value || periodError.value) {
    return;
  }
  resetError();
  roomAssignmentsError.value = undefined;
  try {
    const created = await useTeachingService().addTeaching(props.yearId, {
      ...teaching,
      title: teaching.name,
    });
    const createdTeachingId: number = created.id;

    if (slotTypeSelections.value.length > 0) {
      await syncRoomAssignments(createdTeachingId);
    }

    emit('successfullyAdded', created);
  } catch (error: unknown) {
    const message = extractErrorMessage(error);
    setError(message);
  }
};

onMounted(async () => {
  isLoadingRoomAssignments.value = true;
  await Promise.all([fetchRooms(), fetchSlotTypes(), fetchPromotions(props.yearId)]);
  isLoadingRoomAssignments.value = false;
});
</script>

<template>
  <form class="flex flex-col gap-6" @submit.prevent="handleAdd">
    <FormSection title="Informations générales">
      <FormField
        v-model="teaching.name"
        name="name"
        label="Intitulé de la ressource"
        placeholder="ex : R1.01 - Développement web"
        :error="nameError"
        required
      />
      <FormField
        v-model="teaching.apogee_code"
        name="apogee_code"
        label="Code Apogée"
        placeholder="ex : TIN13A1S"
        :error="apogeeCodeError"
        autocomplete="off"
        required
      />
      <FormField
        v-model="selectedPeriodId"
        name="period_id"
        label="Période"
        :type="FormInputType.SELECT"
        :options="periodsOptions"
        :error="periodError"
        :disabled="periodsOptions.length === 0"
      />
    </FormSection>
    <FormSection
      title="Volumes horaires"
      description="Indiquez les volumes initiaux et continus pour chaque type de cours."
      bordered
    >
      <FormMCCCTable
        class="w-full h-full"
        :mccc-form-input="{
          continuing_cm: teaching.continuing_cm,
          continuing_td: teaching.continuing_td,
          continuing_tp: teaching.continuing_tp,
          initial_cm: teaching.initial_cm,
          initial_td: teaching.initial_td,
          initial_tp: teaching.initial_tp,
        }"
        @update-m-c-c-c-form-input="updateMcccFormInput"
      />
    </FormSection>
    <FormSection
      title="Besoins en ordinateurs"
      description="Indiquez pour quels types de cours des ordinateurs en salle sont requis (au moins 1 PC pour 2 élèves)."
      bordered
    >
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label
          class="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition select-none"
          :class="
            teaching.cm_requires_computers
              ? 'bg-yellow-50 border-yellow-400 text-yellow-950 shadow-xs'
              : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
          "
        >
          <input
            v-model="teaching.cm_requires_computers"
            type="checkbox"
            class="rounded border-gray-300 text-yellow-600 focus:ring-yellow-400 w-4 h-4 cursor-pointer"
            @change="$emit('edited')"
          />
          <div class="flex flex-col">
            <span class="font-bold text-sm">CM</span>
            <span class="text-xs text-gray-500">Ordinateurs requis</span>
          </div>
        </label>

        <label
          class="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition select-none"
          :class="
            teaching.td_requires_computers
              ? 'bg-red-50 border-red-300 text-red-950 shadow-xs'
              : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
          "
        >
          <input
            v-model="teaching.td_requires_computers"
            type="checkbox"
            class="rounded border-gray-300 text-red-600 focus:ring-red-400 w-4 h-4 cursor-pointer"
            @change="$emit('edited')"
          />
          <div class="flex flex-col">
            <span class="font-bold text-sm">TD</span>
            <span class="text-xs text-gray-500">Ordinateurs requis</span>
          </div>
        </label>

        <label
          class="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition select-none"
          :class="
            teaching.tp_requires_computers
              ? 'bg-cyan-50 border-cyan-400 text-cyan-950 shadow-xs'
              : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
          "
        >
          <input
            v-model="teaching.tp_requires_computers"
            type="checkbox"
            class="rounded border-gray-300 text-cyan-600 focus:ring-cyan-400 w-4 h-4 cursor-pointer"
            @change="$emit('edited')"
          />
          <div class="flex flex-col">
            <span class="font-bold text-sm">TP</span>
            <span class="text-xs text-gray-500">Ordinateurs requis (défaut)</span>
          </div>
        </label>
      </div>
    </FormSection>
    <FormSection
      title="Salles assignées par type de cours"
      description="Cochez les salles disponibles pour chaque type de cours."
      bordered
    >
      <template v-if="isLoadingRoomAssignments">
        <p class="text-sm text-gray-500">Chargement des assignations…</p>
      </template>
      <template v-else>
        <p v-if="roomAssignmentsError" class="text-sm text-red-500">
          {{ roomAssignmentsError }}
        </p>
        <template v-if="slotTypeSelections.length > 0">
          <article
            v-for="selection in slotTypeSelections"
            :key="selection.type.id"
            class="flex flex-col gap-3"
          >
            <header class="flex items-center gap-2">
              <span class="font-semibold text-base">
                {{ selection.type.name }}
              </span>
              <span class="text-sm text-gray-500"> ({{ selection.type.acronym }}) </span>
            </header>
            <MultiSelectCheckboxGrid
              v-if="rooms.length"
              :key="selection.type.id"
              v-model="selection.selectedRoomIds"
              :name="`room_ids_${selection.type.id}`"
              :items="roomOptions"
              @change="handleRoomSelectionChange"
            />
            <p v-else class="text-sm text-gray-500">
              Aucune salle n'est disponible pour le moment.
            </p>
          </article>
        </template>
        <p v-else class="text-sm text-gray-500">Aucun type de cours n'est disponible.</p>
      </template>
    </FormSection>
    <FormActions>
      <FormButton
        type="submit"
        class="bg-green-500 hover:bg-green-600 text-white w-full sm:w-auto transition-colors"
      >
        Ajouter
      </FormButton>
    </FormActions>
  </form>
  <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetError" />
</template>
