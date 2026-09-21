<script setup lang="ts">
/**
 * A script setup for a component that allows the user to add a promotion to a year.
 *
 * It emits a "successfullyAdded" event with the newly created promotion as argument when the
 * addition is successful.
 *
 * It uses the yearId prop to determine the year to which the promotion should be added.
 */
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import MultiSelectCheckboxGrid from "@/Components/Form/MultiSelectCheckboxGrid.vue";
import { Promotion } from "@/types/models/groups";
import { MESSAGES } from "@/constants";
import { computed, onMounted, reactive, ref, watch } from "vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import { usePromotionService } from "@/services/groups/promotionService";
import { useErrorMessage } from "@/composables/useErrorMessage";
import { usePeriodService } from "@/services/periodsService";
import { Period, PeriodType } from "@/types/models/periods";

const props = defineProps<{ yearId: number }>();

const emit = defineEmits(["successfullyAdded", "edited"]);

const promotionService = usePromotionService();
const periodService = usePeriodService();
const promotion = reactive<Promotion>({ id: 0, name: "" });
const nameError = ref<string | undefined>();
const semesterError = ref<string | undefined>();
const semesters = ref<Period[]>([]);
const selectedSemesterIds = ref<number[]>([]);
const isLoadingSemesters = ref<boolean>(false);

const { errorMessage, setError, resetError } = useErrorMessage();

watch(
    () => promotion.name,
    () => {
        nameError.value = undefined;
        emit("edited");
    }
);

const handleAdd = async () => {
    if (promotion.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_PROMOTION_NAME_ERROR_MESSAGE;
        return;
    }
    if (!selectedSemesterIds.value.length) {
        semesterError.value = MESSAGES.EMPTY_SEMESTER_SELECTION_ERROR_MESSAGE;
        return;
    }
    resetError();
    try {
        const returnedPromotion = await promotionService.addPromotion(
            props.yearId,
            {
                name: promotion.name,
                semester_ids: selectedSemesterIds.value,
            }
        );
        emit("successfullyAdded", returnedPromotion);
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
        emit("edited");
    },
    { deep: true }
);
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormField
            label="Nom de la promotion"
            v-model="promotion.name"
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
