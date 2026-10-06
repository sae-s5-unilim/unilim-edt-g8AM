<script setup lang="ts">
import FormField from "@/Components/Form/FormField.vue";
import FormSection from "@/Components/Form/FormSection.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import MultiSelectCheckboxGrid from "@/Components/Form/MultiSelectCheckboxGrid.vue";
import FormMCCCTable from "@/Features/FormMCCCTable.vue";
import FormButton from "@/Components/FormButton.vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import { Teaching, MCCCFormInput } from "@/types/models/teachings";
import { Period, PeriodType } from "@/types/models/periods";
import { FormInputType, SelectOption } from "@/types/models/utils";
import { reactive, ref, watch, computed, onMounted } from "vue";
import axios, { AxiosError } from "axios";
import { API_ENDPOINTS, MESSAGES } from "@/constants";
import { useErrorMessage } from "@/composables/useErrorMessage";
import { Room } from "@/types/models/rooms";
import { SlotTypeModel } from "@/types/models/slotTypes";

const props = defineProps<{
    yearId: number;
    periods: Period[];
    periodsType: PeriodType;
}>();

const emit = defineEmits(["successfullyAdded", "edited"]);

const teaching = reactive<Teaching>({
    id: 0,
    name: "",
    apogee_code: "",
    initial_cm: 0,
    initial_td: 0,
    initial_tp: 0,
    continuing_cm: 0,
    continuing_td: 0,
    continuing_tp: 0,
    semester: null,
    trimester: null,
    period: undefined,
});

const selectedPeriodId = ref<number | null>(null);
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
    }))
);
const isLoadingRoomAssignments = ref<boolean>(false);
const roomAssignmentsError = ref<string | undefined>();

const extractErrorMessage = (error: unknown): string => {
    if (error instanceof AxiosError && error.response?.data?.error) {
        return error.response.data.error;
    }

    if (error instanceof Error && error.message) {
        return error.message;
    }

    return MESSAGES.DEFAULT_ERROR_MESSAGE;
};

type PeriodWithOptionalNumber = Period & { number?: string | number };

const periodsOptions = computed<SelectOption[]>(() => {
    if (!props.periods?.length) {
        return [];
    }

    const labelPrefix =
        props.periodsType === PeriodType.SEMESTER
            ? "Semestre"
            : props.periodsType === PeriodType.TRIMESTER
            ? "Trimestre"
            : "";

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
        const hasCurrentSelection = options.some(
            (option) => option.value === currentId
        );

        if (!hasCurrentSelection) {
            selectedPeriodId.value = Number(options[0].value);
        }
    },
    { immediate: true }
);

watch(
    selectedPeriodId,
    (periodId) => {
        if (periodId === null) {
            teaching.period = undefined;
            teaching.semester = null;
            teaching.trimester = null;
            return;
        }

        const period = props.periods.find((candidate) => candidate.id === periodId);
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
            emit("edited");
        } else {
            hasSyncedPeriodOnce.value = true;
        }
    },
    { immediate: true }
);

watch(
    () => teaching.name,
    () => {
        nameError.value = undefined;
        emit("edited");
    }
);

watch(
    () => teaching.apogee_code,
    () => {
        apogeeCodeError.value = undefined;
        emit("edited");
    }
);

const updateMcccFormInput = (value: MCCCFormInput) => {
    Object.assign(teaching, value);
    emit("edited");
};

const fetchRooms = async () => {
    try {
        const response = await axios.get(API_ENDPOINTS.ROOMS);
        rooms.value = (response.data as Room[]).slice().sort((a, b) =>
            a.name.localeCompare(b.name)
        );
    } catch (error: unknown) {
        rooms.value = [];
        roomAssignmentsError.value = extractErrorMessage(error);
    }
};

const fetchSlotTypes = async () => {
    try {
        const response = await axios.get(API_ENDPOINTS.SLOT_TYPES);
        slotTypes.value = (response.data as SlotTypeModel[])
            .slice()
            .sort((a, b) => a.order - b.order);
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
    emit("edited");
};

const syncRoomAssignments = async (teachingId: number) => {
    const payload = {
        assignments: slotTypeSelections.value.map((selection) => ({
            type_id: selection.type.id,
            room_ids: selection.selectedRoomIds,
        })),
    };

    try {
        await axios.put(
            `${API_ENDPOINTS.TEACHING}/${teachingId}/room-types`,
            payload
        );
    } catch (error: unknown) {
        const message = extractErrorMessage(error);
        roomAssignmentsError.value = message;
        throw new Error(message);
    }
};

const handleAdd = async () => {
    if (teaching.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_TEACHING_NAME_ERROR_MESSAGE;
    }
    if (teaching.apogee_code.trim() === "") {
        apogeeCodeError.value = MESSAGES.EMPTY_APOGEE_CODE_ERROR_MESSAGE;
    }
    if (!teaching.period) {
        periodError.value = MESSAGES.EMPTY_PERIOD_ERROR_MESSAGE;
    }
    if (nameError.value || apogeeCodeError.value || periodError.value) {
        return;
    }
    resetError();
    roomAssignmentsError.value = undefined;
    try {
        const response = await axios.post(
            `${API_ENDPOINTS.TEACHING}/${props.yearId}`,
            {
                title: teaching.name,
                apogee_code: teaching.apogee_code,
                tp_hours_initial: teaching.initial_tp,
                tp_hours_continued: teaching.continuing_tp,
                td_hours_initial: teaching.initial_td,
                td_hours_continued: teaching.continuing_td,
                cm_hours_initial: teaching.initial_cm,
                cm_hours_continued: teaching.continuing_cm,
                semester:
                    props.periodsType === PeriodType.SEMESTER
                        ? teaching.period?.id
                        : undefined,
                trimester:
                    props.periodsType === PeriodType.TRIMESTER
                        ? teaching.period?.id
                        : undefined,
            }
        );
        const createdTeachingId: number = response.data.teaching.id;

        if (slotTypeSelections.value.length > 0) {
            await syncRoomAssignments(createdTeachingId);
        }

        emit("successfullyAdded", response.data.teaching);
    } catch (error: unknown) {
        const message = extractErrorMessage(error);
        setError(message);
    }
};

onMounted(async () => {
    isLoadingRoomAssignments.value = true;
    await Promise.all([fetchRooms(), fetchSlotTypes()]);
    isLoadingRoomAssignments.value = false;
});
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormSection title="Informations générales">
            <FormField
                label="Intitulé de la ressource"
                placeholder="ex : R1.01 - Développement web"
                :error="nameError"
                v-model="teaching.name"
                required
            />
            <FormField
                label="Code Apogée"
                placeholder="ex : TIN13A1S"
                :error="apogeeCodeError"
                v-model="teaching.apogee_code"
                autocomplete="off"
                required
            />
            <FormField
                label="Période"
                :type="FormInputType.SELECT"
                :options="periodsOptions"
                :error="periodError"
                v-model="selectedPeriodId"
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
                :mcccFormInput="{
                    continuing_cm: teaching.continuing_cm,
                    continuing_td: teaching.continuing_td,
                    continuing_tp: teaching.continuing_tp,
                    initial_cm: teaching.initial_cm,
                    initial_td: teaching.initial_td,
                    initial_tp: teaching.initial_tp
                }"
                @updateMCCCFormInput="updateMcccFormInput"
            />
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
                            <span class="text-sm text-gray-500">
                                ({{ selection.type.acronym }})
                            </span>
                        </header>
                        <MultiSelectCheckboxGrid
                            v-if="rooms.length"
                            :key="selection.type.id"
                            v-model="selection.selectedRoomIds"
                            :items="roomOptions"
                            @change="handleRoomSelectionChange"
                        />
                        <p v-else class="text-sm text-gray-500">
                            Aucune salle n'est disponible pour le moment.
                        </p>
                    </article>
                </template>
                <p v-else class="text-sm text-gray-500">
                    Aucun type de cours n'est disponible.
                </p>
            </template>
        </FormSection>
        <FormActions>
            <FormButton
                class="bg-green-500 text-white w-full sm:w-auto"
                @click="handleAdd"
                >Ajouter</FormButton
            >
        </FormActions>
        <ErrorPopup
            v-if="errorMessage"
            :message="errorMessage!"
            @close="resetError"
        />
    </div>
</template>
