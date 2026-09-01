<script setup lang="ts">
/**
 * A script setup for a component that allows the user to add a subgroup to a year.
 *
 * It emits a "successfullyAdded" event with the newly created subgroup as argument when the
 * addition is successful.
 *
 * It uses the yearId prop to determine the year to which the subgroup should be added.
 */
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import { Subgroup } from "@/types/models/groups";
import { MESSAGES } from "@/constants";
import { reactive, ref, watch } from "vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import { useSubgroupService } from "@/services/groups/subgroupService";
import { useErrorMessage } from "@/composables/useErrorMessage";
import { FormInputType } from "@/types/models/utils";

const props = defineProps<{ groupId: number; yearId: number }>();

const emit = defineEmits(["successfullyAdded", "edited"]);

const subgroupService = useSubgroupService();
const subgroup = reactive<Subgroup>({ id: 0, name: "", students_count: 0 });
const nameError = ref<string | undefined>();
const studentsCountError = ref<string | undefined>();

const { errorMessage, setError, resetError } = useErrorMessage();

watch(
    () => subgroup.name,
    () => {
        nameError.value = undefined;
        emit("edited");
    }
);

watch(
    () => subgroup.students_count,
    () => {
        studentsCountError.value = undefined;
        emit("edited");
    }
);

const handleAdd = () => {
    if (subgroup.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_SUBGROUP_NAME_ERROR_MESSAGE;
        return;
    }
    const studentsCountValue = Number(subgroup.students_count);
    if (Number.isNaN(studentsCountValue) || studentsCountValue <= 0) {
        studentsCountError.value =
            MESSAGES.INVALID_SUBGROUP_STUDENTS_COUNT_ERROR_MESSAGE;
        return;
    }
    resetError();
    subgroupService
        .addSubgroup(props.groupId, {
            name: subgroup.name,
            students_count: studentsCountValue,
        })
        .then((returnedSubgroup) => emit("successfullyAdded", returnedSubgroup))
        .catch((error) => setError(error));
};
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormField
            label="Nom du sous-groupe"
            v-model="subgroup.name"
            :error="nameError"
            required
        />
        <FormField
            label="Nombre d'étudiants"
            :type="FormInputType.NUMBER"
            v-model="subgroup.students_count"
            :error="studentsCountError"
            min="1"
            required
        />
        <FormActions>
            <FormButton
                class="bg-green-500 text-white w-full sm:w-auto"
                @click="handleAdd"
                >Ajouter</FormButton
            >
        </FormActions>
        <ErrorPopup
            v-if="errorMessage"
            :message="errorMessage"
            @close="resetError"
        />
    </div>
</template>
