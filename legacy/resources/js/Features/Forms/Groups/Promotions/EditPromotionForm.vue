<script setup lang="ts">
/**
 * A script setup for a component that allows the user to edit a promotion.
 *
 * It emits a "successfullyEdited" event with the edited promotion as argument when the
 * edition is successful.
 *
 * It emits a "successfullyDeleted" event with the deleted promotion as argument when the
 * deletion is successful.
 *
 * It emits an "edited" event when the user has changed the promotion's name.
 *
 * It uses the yearId and promotion props to determine the year and promotion to edit.
 */
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import MultiSelectCheckboxGrid from "@/Components/Form/MultiSelectCheckboxGrid.vue";
import { Promotion } from "@/types/models/groups";
import { MESSAGES } from "@/constants";
import { computed, onMounted, reactive, ref, watch } from "vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import DeleteConfirmationPopup from "@/Features/Popups/DeleteConfirmationPopup.vue";
import { usePromotionService } from "@/services/groups/promotionService";
import { useErrorMessage } from "@/composables/useErrorMessage";
import { usePeriodService } from "@/services/periodsService";
import { Period, PeriodType } from "@/types/models/periods";

const props = defineProps<{ promotion: Promotion; yearId: number }>();

const emit = defineEmits([
    "successfullyEdited",
    "successfullyDeleted",
    "edited",
]);

const promotionService = usePromotionService();
const periodService = usePeriodService();
const editedPromotion = reactive<Promotion>({ ...props.promotion });
const nameError = ref<string | undefined>();
const semesterError = ref<string | undefined>();
const semesters = ref<Period[]>([]);
const selectedSemesterIds = ref<number[]>([]);
const isLoadingSemesters = ref<boolean>(false);
const isDeleteConfirmationPopupVisible = ref<boolean>(false);
const isSyncingFromProps = ref(false);

const { errorMessage, setError, resetError } = useErrorMessage();

watch(
    () => props.promotion,
    (promotion) => {
        isSyncingFromProps.value = true;
        Object.assign(editedPromotion, promotion);
        selectedSemesterIds.value = promotion.semesters?.map(s => s.id) ?? [];
        nameError.value = undefined;
        semesterError.value = undefined;
        resetError();
        isSyncingFromProps.value = false;
    },
    { deep: true }
);

const showDeleteConfirmationPopup = () =>
    (isDeleteConfirmationPopupVisible.value = true);
const hideDeleteConfirmationPopup = () =>
    (isDeleteConfirmationPopupVisible.value = false);

watch(
    () => editedPromotion.name,
    () => {
        nameError.value = undefined;
        if (!isSyncingFromProps.value) {
            emit("edited");
        }
    }
);

const handleEdit = async () => {
    if (editedPromotion.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_PROMOTION_NAME_ERROR_MESSAGE;
        return;
    }
    if (!selectedSemesterIds.value.length) {
        semesterError.value = MESSAGES.EMPTY_SEMESTER_SELECTION_ERROR_MESSAGE;
        return;
    }
    resetError();
    try {
        const returnedPromotion = await promotionService.updatePromotion({
            id: editedPromotion.id!,
            name: editedPromotion.name,
            semester_ids: selectedSemesterIds.value,
        });
        emit("successfullyEdited", returnedPromotion);
    } catch (error) {
        setError(error);
    }
};

const handleDelete = async () => {
    resetError();
    try {
        await promotionService.deletePromotion(editedPromotion.id!);
        hideDeleteConfirmationPopup();
        emit("successfullyDeleted", editedPromotion.id);
    } catch (error) {
        setError(error);
    }
};

const semesterOptions = computed(() =>
    semesters.value.map((semester) => ({
        id: semester.id,
        label: semester.name,
    }))
);

const fetchSemesters = () => {
    isLoadingSemesters.value = true;
    semesterError.value = undefined;
    periodService
        .getPeriods(props.yearId)
        .then((periods) => {
            semesters.value = periods.filter(
                (period) => period.type === PeriodType.SEMESTER
            );
            // Initialize selectedSemesterIds with promotion's semesters after loading
            selectedSemesterIds.value = props.promotion.semesters?.map(s => s.id) ?? [];
        })
        .catch(() => {
            semesterError.value = MESSAGES.FETCH_PERIODS_ERROR_MESSAGE;
        })
        .finally(() => {
            isLoadingSemesters.value = false;
        });
};

onMounted(fetchSemesters);

watch(
    selectedSemesterIds,
    () => {
        semesterError.value = undefined;
        if (!isSyncingFromProps.value) {
            emit("edited");
        }
    },
    { deep: true }
);
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormField
            label="Nom de la promotion"
            v-model="editedPromotion.name"
            :error="nameError"
            required
        />
        <div class="flex flex-col gap-2">
            <p class="text-base font-medium">Semestres concernés</p>
            <p v-if="semesterError" class="text-sm text-red-500">
                {{ semesterError }}
            </p>
            <p v-else-if="isLoadingSemesters" class="text-sm text-gray-500">
                Chargement des semestres…
            </p>
            <MultiSelectCheckboxGrid
                v-else
                v-model="selectedSemesterIds"
                :items="semesterOptions"
                :columns="3"
            />
        </div>
        <FormActions>
            <FormButton
                class="bg-green-500 text-white w-full sm:w-auto"
                @click="handleEdit"
                >Sauvegarder</FormButton
            >
            <FormButton
                class="bg-red-500 text-white w-full sm:w-auto"
                @click="showDeleteConfirmationPopup"
                >Supprimer</FormButton
            >
        </FormActions>
        <DeleteConfirmationPopup
            :show="isDeleteConfirmationPopupVisible"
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
