<script setup lang="ts">
/**
 * A script setup for a component that allows the user to edit a subgroup.
 *
 * It emits a "successfullyEdited" event with the edited subgroup as argument when the
 * edition is successful.
 *
 * It emits a "successfullyDeleted" event with the deleted subgroup as argument when the
 * deletion is successful.
 *
 * It emits an "edited" event when the user has changed the subgroup's name.
 *
 * It uses the yearId and subgroup props to determine the year and subgroup to edit.
 */
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import { Subgroup } from "@/types/models/groups";
import { MESSAGES } from "@/constants";
import { reactive, ref, watch } from "vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import DeleteConfirmationPopup from "@/Features/Popups/DeleteConfirmationPopup.vue";
import { useSubgroupService } from "@/services/groups/subgroupService";
import { useErrorMessage } from "@/composables/useErrorMessage";
import { FormInputType } from "@/types/models/utils";

const props = defineProps<{ subgroup: Subgroup; yearId: number }>();

const emit = defineEmits([
    "successfullyEdited",
    "successfullyDeleted",
    "edited",
]);

const subgroupService = useSubgroupService();
const editedSubgroup = reactive<Subgroup>({ ...props.subgroup });
const nameError = ref<string | undefined>();
const studentsCountError = ref<string | undefined>();
const isDeleteConfirmationPopupVisible = ref<boolean>(false);
const isSyncingFromProps = ref(false);

const { errorMessage, setError, resetError } = useErrorMessage();

watch(
    () => props.subgroup,
    (subgroup) => {
        isSyncingFromProps.value = true;
        Object.assign(editedSubgroup, subgroup);
        nameError.value = undefined;
        studentsCountError.value = undefined;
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
    () => editedSubgroup.name,
    () => {
        nameError.value = undefined;
        if (!isSyncingFromProps.value) {
            emit("edited");
        }
    }
);

watch(
    () => editedSubgroup.students_count,
    () => {
        studentsCountError.value = undefined;
        if (!isSyncingFromProps.value) {
            emit("edited");
        }
    }
);

const handleEdit = () => {
    if (editedSubgroup.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_SUBGROUP_NAME_ERROR_MESSAGE;
        return;
    }
    const studentsCountValue = Number(editedSubgroup.students_count);
    if (Number.isNaN(studentsCountValue) || studentsCountValue <= 0) {
        studentsCountError.value =
            MESSAGES.INVALID_SUBGROUP_STUDENTS_COUNT_ERROR_MESSAGE;
        return;
    }
    resetError();
    subgroupService
        .updateSubgroup(editedSubgroup.id!, {
            name: editedSubgroup.name,
            students_count: studentsCountValue,
        })
        .then((returnedSubgroup) => emit("successfullyEdited", returnedSubgroup))
        .catch((error) => setError(error));
};

const handleDelete = () => {
    resetError();
    subgroupService
        .deleteSubgroup(editedSubgroup.id!)
        .then(() => {
            hideDeleteConfirmationPopup();
            emit("successfullyDeleted", editedSubgroup.id);
        })
        .catch((error) => setError(error));
};
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormField
            label="Nom du sous-groupe"
            v-model="editedSubgroup.name"
            :error="nameError"
            required
        />
        <FormField
            label="Nombre d'étudiants"
            :type="FormInputType.NUMBER"
            v-model="editedSubgroup.students_count"
            :error="studentsCountError"
            min="1"
            required
        />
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
            v-if="isDeleteConfirmationPopupVisible"
            @delete="handleDelete"
            @cancel="hideDeleteConfirmationPopup"
        />
        <ErrorPopup
            v-if="errorMessage"
            :message="errorMessage"
            @close="resetError"
        />
    </div>
</template>
