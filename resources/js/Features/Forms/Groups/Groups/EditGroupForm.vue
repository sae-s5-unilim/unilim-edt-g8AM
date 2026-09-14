<script setup lang="ts">
/**
 * A script setup for a component that allows the user to edit a group.
 *
 * It emits a "successfullyEdited" event with the edited group as argument when the
 * edition is successful.
 *
 * It emits a "successfullyDeleted" event with the deleted group as argument when the
 * deletion is successful.
 *
 * It emits an "edited" event when the user has changed the group's name.
 *
 * It uses the yearId and group props to determine the year and group to edit.
 */
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import { Group } from "@/types/models/groups";
import { MESSAGES } from "@/constants";
import { reactive, ref, watch } from "vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import DeleteConfirmationPopup from "@/Features/Popups/DeleteConfirmationPopup.vue";
import { useGroupService } from "@/services/groups/groupService";
import { useErrorMessage } from "@/composables/useErrorMessage";

const props = defineProps<{ group: Group }>();

const emit = defineEmits([
    "successfullyEdited",
    "successfullyDeleted",
    "edited",
]);

const groupService = useGroupService();

const editedGroup = reactive<Group>({ ...props.group });
const nameError = ref<string | undefined>();
const isDeleteConfirmationPopupVisible = ref<boolean>(false);
const isSyncingFromProps = ref(false);

const { errorMessage, setError, resetError } = useErrorMessage();

watch(
    () => props.group,
    (group) => {
        isSyncingFromProps.value = true;
        Object.assign(editedGroup, group);
        nameError.value = undefined;
        resetError();
        isSyncingFromProps.value = false;
    },
    { deep: true }
);

const showDeleteConfirmationPopup = () => {
    isDeleteConfirmationPopupVisible.value = true;
    console.log("hello");
}
const hideDeleteConfirmationPopup = () =>
    (isDeleteConfirmationPopupVisible.value = false);

watch(
    () => editedGroup.name,
    () => {
        nameError.value = undefined;
        if (!isSyncingFromProps.value) {
            emit("edited");
        }
    }
);

const handleEdit = async () => {
    if (editedGroup.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_GROUP_NAME_ERROR_MESSAGE;
        return;
    }
    resetError();
    groupService
        .updateGroup({ ...editedGroup })
        .then((returnedGroup) => emit("successfullyEdited", returnedGroup))
        .catch((error) => setError(error));
};

const handleDelete = async () => {
    resetError();
    groupService
        .deleteGroup(editedGroup.id!)
        .then(() => {
            hideDeleteConfirmationPopup();
            emit("successfullyDeleted", editedGroup.id);
        })
        .catch((error) => setError(error));
};
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormField
            label="Nom du groupe"
            v-model="editedGroup.name"
            :error="nameError"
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
