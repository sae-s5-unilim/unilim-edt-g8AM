<script setup lang="ts">
/**
 * A script setup for a component that allows the user to add a group to a year.
 *
 * It emits a "successfullyAdded" event with the newly created group as argument when the
 * addition is successful.
 *
 * It uses the yearId prop to determine the year to which the group should be added.
 */
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import { Group } from "@/types/models/groups";
import { MESSAGES } from "@/constants";
import { reactive, ref, watch } from "vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import { useGroupService } from "@/services/groups/groupService";
import { useErrorMessage } from "@/composables/useErrorMessage";

const props = defineProps<{ promotionId: number }>();

const emit = defineEmits(["successfullyAdded", "edited"]);

const groupService = useGroupService();
const group = reactive<Group>({ id: 0, name: "" });
const nameError = ref<string | undefined>();

const { errorMessage, setError, resetError } = useErrorMessage();

watch(
    () => group.name,
    () => {
        nameError.value = undefined;
        emit("edited");
    }
);

const handleAdd = async () => {
    if (group.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_GROUP_NAME_ERROR_MESSAGE;
        return;
    }
    resetError();
    groupService
        .addGroup(props.promotionId, { ...group })
        .then((returnedGroup) => emit("successfullyAdded", returnedGroup))
        .catch((error) => setError(error));
};
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormField
            label="Nom du groupe"
            v-model="group.name"
            :error="nameError"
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
            :message="errorMessage!"
            @close="resetError"
        />
    </div>
</template>
