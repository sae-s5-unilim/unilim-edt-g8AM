<script setup lang="ts">
import FormField from '@/ui/form/FormField.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { FormInputType, SelectOption } from '@/types/models/utils';
import { reactive, ref, computed, watch } from 'vue';
import { User, TeacherStatus } from '@/types/models/teachers';
import { useTeacherService } from '@/services/teacherService';
import { MESSAGES } from '@/constants';
import { useErrorMessage } from '@/composables/useErrorMessage';

const teacherService = useTeacherService();

const props = defineProps<{
  yearId: number;
  users: User[];
}>();

const emit = defineEmits(['successfullyAdded', 'edited']);

const teacher = reactive<{ user: User | null; status: TeacherStatus | null }>({
  user: props.users?.[0] ?? null,
  status: null,
});

const selectedUserId = ref<number | null>(props.users?.[0]?.id ?? null);
const selectedStatus = ref<TeacherStatus | null>(null);
const userError = ref<string | undefined>();
const { errorMessage, setError, resetError } = useErrorMessage();

const userOptions = computed<SelectOption[]>(
  () => props.users?.map((user) => ({ label: user.username, value: user.id })) || [],
);

const statusOptions = ref<SelectOption[]>([
  { label: 'Non défini', value: null },
  { label: 'Chercheur', value: 'RESEARCHER' },
  { label: 'Intervenant', value: 'CONTRACTOR' },
  { label: 'Poste', value: 'STAFF' },
  { label: 'Autre', value: 'OTHER' },
]);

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
  { immediate: true, deep: true },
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
  emit('edited');
});

watch(selectedStatus, (value) => {
  teacher.status = value;
  emit('edited');
});

const handleAdd = () => {
  if (!teacher.user) {
    userError.value = MESSAGES.DEFAULT_ERROR_MESSAGE;
    return;
  }

  resetError();
  teacherService
    .addTeacher(props.yearId, { user: teacher.user, status: teacher.status })
    .then((returnedTeacher) => emit('successfullyAdded', returnedTeacher))
    .catch((error) => setError(error));
};
</script>

<template>
  <form class="flex flex-col gap-6" @submit.prevent="handleAdd">
    <FormField
      v-model="selectedUserId"
      name="user_id"
      label="Utilisateur"
      :type="FormInputType.SELECT"
      :options="userOptions"
      :error="userError"
    />
    <FormField
      v-model="selectedStatus"
      name="status"
      label="Statut"
      :type="FormInputType.SELECT"
      :options="statusOptions"
    />
    <FormActions>
      <FormButton
        type="submit"
        class="bg-green-500 hover:bg-green-600 text-white w-full sm:w-auto transition-colors"
      >
        Ajouter
      </FormButton>
    </FormActions>
  </form>
  <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetError" />
</template>
