<script setup lang="ts">
import FormField from "@/Components/Form/FormField.vue";
import FormSection from "@/Components/Form/FormSection.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import MultiSelectCheckboxGrid from "@/Components/Form/MultiSelectCheckboxGrid.vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import DeleteConfirmationPopup from "@/Features/Popups/DeleteConfirmationPopup.vue";
import FormMCCCTable from "@/Features/FormMCCCTable.vue";
import FormButton from "@/Components/FormButton.vue";
import { Teaching, MCCCFormInput } from "@/types/models/teachings";
import { Period, PeriodType } from "@/types/models/periods";
import { FormInputType, SelectOption } from "@/types/models/utils";
import { Room } from "@/types/models/rooms";
import { SlotTypeModel } from "@/types/models/slotTypes";
import { computed, reactive, ref, watch, onMounted } from "vue";
import axios, { AxiosError } from "axios";
import { API_ENDPOINTS, MESSAGES } from "@/constants";
import { useErrorMessage } from "@/composables/useErrorMessage";

const props = defineProps<{
    teaching: Teaching;
    periods: Period[];
    periodsType: PeriodType;
}>();

const emit = defineEmits([
    "successfullyEdited",
    "successfullyDeleted",
    "edited",
]);

type SlotTypeSelection = {
    type: SlotTypeModel;
    selectedRoomIds: number[];
};

const cloneTeaching = (teaching: Teaching): Teaching => ({
    ...teaching,
    period: teaching.period ? { ...teaching.period } : undefined,
});

const editedTeaching = reactive<Teaching>(cloneTeaching(props.teaching));
const selectedPeriodId = ref<number | null>(props.teaching.period?.id ?? null);
const hasSyncedPeriodOnce = ref(false);

const slotTypeSelections = ref<SlotTypeSelection[]>([]);
const rooms = ref<Room[]>([]);
const roomOptions = computed(() =>
    rooms.value.map((room) => ({
        id: room.id,
        label: room.name,
    }))
);
const isLoadingRoomAssignments = ref<boolean>(false);
const roomAssignmentsError = ref<string | undefined>();

const nameError = ref<string | undefined>();
const apogeeCodeError = ref<string | undefined>();
const periodError = ref<string | undefined>();

const { errorMessage, setError, resetError } = useErrorMessage();
const isSyncingFromProps = ref(false);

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

const extractErrorMessage = (error: unknown): string => {
    if (error instanceof AxiosError && error.response?.data?.error) {
        return error.response.data.error;
    }

    if (error instanceof Error && error.message) {
        return error.message;
    }

    return MESSAGES.DEFAULT_ERROR_MESSAGE;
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

const fetchTeachingRoomTypes = async () => {
    isLoadingRoomAssignments.value = true;
    roomAssignmentsError.value = undefined;

    try {
        const response = await axios.get(
            `${API_ENDPOINTS.TEACHING}/${props.teaching.id}/room-types`
        );

        slotTypeSelections.value = (response.data as Array<{
            type: SlotTypeModel;
            rooms: Array<{ id: number }>;
        }>)
            .map((item) => ({
                type: item.type,
                selectedRoomIds: item.rooms.map((room) => room.id),
            }))
            .sort((a, b) => a.type.order - b.type.order);
    } catch (error: unknown) {
        slotTypeSelections.value = [];
        roomAssignmentsError.value = extractErrorMessage(error);
    } finally {
        isLoadingRoomAssignments.value = false;
    }
};

const handleRoomSelectionChange = () => {
    emit("edited");
};

const syncRoomAssignments = async () => {
    const payload = {
        assignments: slotTypeSelections.value.map((selection) => ({
            type_id: selection.type.id,
            room_ids: selection.selectedRoomIds,
        })),
    };

    try {
        await axios.put(
            `${API_ENDPOINTS.TEACHING}/${props.teaching.id}/room-types`,
            payload
        );
    } catch (error: unknown) {
        const message = extractErrorMessage(error);
        roomAssignmentsError.value = message;
        throw new Error(message);
    }
};

watch(
    () => props.teaching,
    (teaching) => {
        isSyncingFromProps.value = true;
        Object.assign(editedTeaching, cloneTeaching(teaching));
        selectedPeriodId.value = teaching.period?.id ?? null;
        hasSyncedPeriodOnce.value = false;
        nameError.value = undefined;
        apogeeCodeError.value = undefined;
        periodError.value = undefined;
        isSyncingFromProps.value = false;
    },
    { deep: true }
);

watch(
    periodsOptions,
    (options) => {
        if (!options.length) {
            selectedPeriodId.value = null;
            editedTeaching.period = undefined;
            editedTeaching.semester = null;
            editedTeaching.trimester = null;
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
            editedTeaching.period = undefined;
            editedTeaching.semester = null;
            editedTeaching.trimester = null;
            return;
        }

        const period = props.periods.find((candidate) => candidate.id === periodId);
        editedTeaching.period = period;

        if (props.periodsType === PeriodType.SEMESTER) {
            editedTeaching.semester = period?.id ?? null;
            editedTeaching.trimester = null;
        } else if (props.periodsType === PeriodType.TRIMESTER) {
            editedTeaching.trimester = period?.id ?? null;
            editedTeaching.semester = null;
        } else {
            editedTeaching.semester = null;
            editedTeaching.trimester = null;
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
    () => editedTeaching.name,
    () => {
        nameError.value = undefined;

        if (!isSyncingFromProps.value) {
            emit("edited");
        }
    }
);

watch(
    () => editedTeaching.apogee_code,
    () => {
        apogeeCodeError.value = undefined;

        if (!isSyncingFromProps.value) {
            emit("edited");
        }
    }
);

const updateMCCCFormInput = (value: MCCCFormInput) => {
    Object.assign(editedTeaching, value);
    emit("edited");
};

const handleEdit = async () => {
    if (editedTeaching.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_TEACHING_NAME_ERROR_MESSAGE;
    }
    if (editedTeaching.apogee_code.trim() === "") {
        apogeeCodeError.value = MESSAGES.EMPTY_APOGEE_CODE_ERROR_MESSAGE;
    }
    if (!editedTeaching.period) {
        periodError.value = MESSAGES.EMPTY_PERIOD_ERROR_MESSAGE;
    }
    if (nameError.value || apogeeCodeError.value || periodError.value) {
        return;
    }
    try {
        resetError();
        roomAssignmentsError.value = undefined;

        const response = await axios.put(
            `${API_ENDPOINTS.TEACHING}/${props.teaching.id}`,
            {
                title: editedTeaching.name,
                apogee_code: editedTeaching.apogee_code,
                tp_hours_initial: editedTeaching.initial_tp,
                tp_hours_continued: editedTeaching.continuing_tp,
                td_hours_initial: editedTeaching.initial_td,
                td_hours_continued: editedTeaching.continuing_td,
                cm_hours_initial: editedTeaching.initial_cm,
                cm_hours_continued: editedTeaching.continuing_cm,
                semester:
                    props.periodsType === PeriodType.SEMESTER
                        ? editedTeaching.period?.id
                        : undefined,
                trimester:
                    props.periodsType === PeriodType.TRIMESTER
                        ? editedTeaching.period?.id
                        : undefined,
            }
        );

        await syncRoomAssignments();
        await fetchTeachingRoomTypes();
        emit("successfullyEdited", response.data.teaching);
    } catch (error: unknown) {
        const message = extractErrorMessage(error);
        setError(message);
    }
};

const isDeleteConfirmationPopupVisible = ref<boolean>(false);

const showDeleteConfirmationPopup = () => {
    console.log("Opening delete confirmation popup for teaching:", props.teaching.id);
    isDeleteConfirmationPopupVisible.value = true;
};

const hideDeleteConfirmationPopup = () => {
    console.log("Closing delete confirmation popup");
    isDeleteConfirmationPopupVisible.value = false;
};

const handleDelete = async () => {
    console.log("handleDelete called for teaching:", props.teaching.id);
    resetError();
    roomAssignmentsError.value = undefined;
    
    try {
        console.log("Sending DELETE request to:", `${API_ENDPOINTS.TEACHING}/${props.teaching.id}`);
        const response = await axios.delete(
            `${API_ENDPOINTS.TEACHING}/${props.teaching.id}`
        );
        console.log("DELETE request successful:", response.data);
        hideDeleteConfirmationPopup();
        emit("successfullyDeleted", props.teaching.id);
    } catch (error: unknown) {
        console.error("DELETE request failed:", error);
        const message = extractErrorMessage(error);
        setError(message);
        hideDeleteConfirmationPopup();
    }
};

onMounted(async () => {
    await Promise.all([fetchRooms(), fetchTeachingRoomTypes()]);
});
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormSection title="Informations générales">
            <FormField
                label="Intitulé de la ressource"
                placeholder="ex : R1.01 - Développement web"
                :error="nameError"
                v-model="editedTeaching.name"
                required
            />
            <FormField
                label="Code Apogée"
                placeholder="ex : TIN13A1S"
                :error="apogeeCodeError"
                v-model="editedTeaching.apogee_code"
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
            description="Actualisez les volumes initiaux et continus pour chaque type de cours."
            bordered
        >
            <FormMCCCTable
                class="w-full h-full"
                :mcccFormInput="{
                    continuing_cm: editedTeaching.continuing_cm,
                    continuing_td: editedTeaching.continuing_td,
                    continuing_tp: editedTeaching.continuing_tp,
                    initial_cm: editedTeaching.initial_cm,
                    initial_td: editedTeaching.initial_td,
                    initial_tp: editedTeaching.initial_tp
                }"
                @updateMCCCFormInput="updateMCCCFormInput"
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
                @click="handleEdit"
                >Sauvegarder</FormButton
            >
            <button
                type="button"
                class="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white w-full sm:w-auto transition-colors font-medium"
                @click.prevent.stop="showDeleteConfirmationPopup"
            >
                Supprimer
            </button>
        </FormActions>
        <DeleteConfirmationPopup
            v-if="isDeleteConfirmationPopupVisible"
            :show="true"
            @delete="handleDelete"
            @cancel="hideDeleteConfirmationPopup"
        />
        <ErrorPopup
            v-if="errorMessage"
            :message="errorMessage!"
            @close="resetError"
        />
    </div>
</template>
