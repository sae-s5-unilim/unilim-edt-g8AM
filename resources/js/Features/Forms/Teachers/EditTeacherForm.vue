<script setup lang="ts">
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import DeleteConfirmationPopup from "@/Features/Popups/DeleteConfirmationPopup.vue";
import TeacherAvailabilities from "@/Components/TeacherAvailabilities.vue";
import { FormInputType, SelectOption } from "@/types/models/utils";
import { reactive, ref, computed, watch, onMounted } from "vue";
import { Teacher, TeacherUpdateInput, User, TeacherAvailabilityInput } from "@/types/models/teachers";
import { useTeacherService } from "@/services/teacherService";
import { MESSAGES } from "@/constants";
import { useErrorMessage } from "@/composables/useErrorMessage";

const props = defineProps<{
    teacher: Teacher;
    users: User[];
    yearId: number;
}>();

const emit = defineEmits([
    "successfullyEdited",
    "successfullyDeleted",
    "edited",
]);

const teacherService = useTeacherService();

const editedTeacher = reactive<TeacherUpdateInput>({
    id: props.teacher.id,
    user: props.teacher.user,
});

const selectedUserId = ref<number | null>(props.teacher.user?.id ?? null);
const userError = ref<string | undefined>();
const { errorMessage, setError, resetError } = useErrorMessage();
const isSyncingFromProps = ref(false);

const availabilities = ref<TeacherAvailabilityInput[]>(
    props.teacher.availabilities?.map(a => ({
        id: a.id,
        day_id_enum: a.day_id_enum,
        available_from: a.available_from,
        available_to: a.available_to,
        week_id: a.week_id,
        is_recurring: a.is_recurring ?? false,
    })) || []
);

const weekOptions = ref<SelectOption[]>([]);

onMounted(async () => {
    weekOptions.value = Array.from({ length: 52 }, (_, i) => ({
        label: `Semaine ${i + 1}`,
        value: i + 1
    }));
});

const userOptions = computed<SelectOption[]>(() =>
    props.users.map((user) => ({ label: user.username, value: user.id }))
);

watch(
    () => props.teacher,
    (teacher) => {
        isSyncingFromProps.value = true;
        editedTeacher.id = teacher.id;
        editedTeacher.user = teacher.user;
        selectedUserId.value = teacher.user?.id ?? null;
        userError.value = undefined;
        isSyncingFromProps.value = false;
    },
    { deep: true }
);

watch(
    () => props.users,
    (users) => {
        if (!users?.length) {
            selectedUserId.value = null;
            return;
        }

        if (selectedUserId.value === null) {
            selectedUserId.value = users[0].id;
        }
    },
    { deep: true }
);

watch(selectedUserId, (value) => {
    if (value === null) {
        return;
    }

    const selectedUser = props.users.find((user) => user.id === value);

    if (!selectedUser) {
        userError.value = MESSAGES.DEFAULT_ERROR_MESSAGE;
        return;
    }

    editedTeacher.user = selectedUser;
    userError.value = undefined;

    if (!isSyncingFromProps.value) {
        emit("edited");
    }
});

const handleEdit = async () => {
    resetError();
    try {
        const cleanedAvailabilities = availabilities.value.map(({ day_id_enum, available_from, available_to, week_id }) => ({
            day_id_enum,
            available_from,
            available_to,
            week_id
        }));
        
        const dataToSend = {
            ...editedTeacher,
            availabilities: cleanedAvailabilities,
        };
        console.log('Données envoyées:', dataToSend);
        console.log('Availabilities nettoyées:', cleanedAvailabilities);
        
        await teacherService.updateTeacher(dataToSend);
        emit("successfullyEdited", { ...editedTeacher });
    } catch (error) {
        console.error('Erreur lors de la mise à jour:', error);
        setError(error);
    }
};

const handleAvailabilitiesUpdate = (newAvailabilities: TeacherAvailabilityInput[]) => {
    console.log('Mise à jour des availabilities:', newAvailabilities);
    availabilities.value = newAvailabilities;
};

const isDeleteConfirmationPopupVisible = ref(false);
const showDeleteConfirmationPopup = () => (isDeleteConfirmationPopupVisible.value = true);
const hideDeleteConfirmationPopup = () => (isDeleteConfirmationPopupVisible.value = false);

const handleDelete = async () => {
    resetError();
    try {
        await teacherService.deleteTeacher(props.teacher.id);
        hideDeleteConfirmationPopup();
        emit("successfullyDeleted", props.teacher.id);
    } catch (error) {
        setError(error);
    }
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
        
        <TeacherAvailabilities
            :availabilities="availabilities"
            :weeks="weekOptions"
            @update:availabilities="handleAvailabilitiesUpdate"
            @edited="emit('edited')"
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
        <ErrorPopup
            v-if="errorMessage"
            :message="errorMessage!"
            @close="resetError"
        />
        <DeleteConfirmationPopup
            v-if="isDeleteConfirmationPopupVisible"
            :show="true"
            @delete="handleDelete"
            @cancel="hideDeleteConfirmationPopup"
        />
    </div>
</template>
