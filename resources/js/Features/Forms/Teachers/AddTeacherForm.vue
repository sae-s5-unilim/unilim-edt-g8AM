<script setup lang="ts">
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import { FormInputType, SelectOption } from "@/types/models/utils";
import { reactive, ref, computed, watch } from "vue";
import { User } from "@/types/models/teachers";
import { useTeacherService } from "@/services/teacherService";
import { MESSAGES } from "@/constants";
import { useErrorMessage } from "@/composables/useErrorMessage";

const teacherService = useTeacherService();

const props = defineProps<{
    yearId: number;
    users: User[];
}>();

const emit = defineEmits(["successfullyAdded", "edited"]);

const teacher = reactive<{ user: User | null }>({
    user: props.users?.[0] ?? null,
});

const selectedUserId = ref<number | null>(props.users?.[0]?.id ?? null);
const userError = ref<string | undefined>();
const { errorMessage, setError, resetError } = useErrorMessage();

const userOptions = computed<SelectOption[]>(
    () => props.users?.map((user) => ({ label: user.username, value: user.id })) || []
);

watch(
    () => props.users,
    (users) => {
        if (!users?.length) {
            teacher.user = null;
            selectedUserId.value = null;
            return;
        }

        if (selectedUserId.value === null) {
            selectedUserId.value = users[0].id;
        }
    },
    { immediate: true, deep: true }
);

watch(selectedUserId, (value) => {
    if (value === null) {
        teacher.user = null;
        return;
    }

    const selectedUser = props.users.find((user) => user.id === value);

    if (!selectedUser) {
        userError.value = MESSAGES.DEFAULT_ERROR_MESSAGE;
        return;
    }

    teacher.user = selectedUser;
    userError.value = undefined;
    emit("edited");
});

const handleAdd = async () => {
    if (!teacher.user) {
        userError.value = MESSAGES.DEFAULT_ERROR_MESSAGE;
        return;
    }

    resetError();
    teacherService
        .addTeacher(props.yearId, { user: teacher.user })
        .then((returnedTeacher) => emit("successfullyAdded", returnedTeacher))
        .catch((error) => setError(error));
};
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormField
            label="Utilisateur"
            :type="FormInputType.SELECT"
            :options="userOptions"
            :error="userError"
            v-model="selectedUserId"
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
