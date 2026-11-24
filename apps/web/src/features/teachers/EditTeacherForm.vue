<script setup lang="ts">
import FormField from '@/ui/form/FormField.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import TeacherAvailabilities from '@/features/teachers/TeacherAvailabilities.vue';
import { FormInputType, SelectOption } from '@/types/models/utils';
import { reactive, ref, computed, watch, onMounted, useId } from 'vue';
import {
  Teacher,
  TeacherUpdateInput,
  User,
  TeacherAvailabilityInput,
} from '@/types/models/teachers';
import { useTeacherService } from '@/services/teacherService';
import { MESSAGES } from '@/constants';
import { useErrorMessage } from '@/composables/useErrorMessage';
import { teacherStatusSchema, validateAvailabilitiesList, type Week } from '@unilim-edt/shared';
import { fromLegacyAvailability } from '@/services/adapters';
import { api } from '@/api/client';

const props = defineProps<{
  teacher: Teacher;
  users: User[];
  yearId: number;
}>();

const emit = defineEmits(['successfullyEdited', 'successfullyDeleted', 'edited']);

const teacherService = useTeacherService();

const formId = useId();

const editedTeacher = reactive<TeacherUpdateInput>({
  id: props.teacher.id,
  user: props.teacher.user,
  status: props.teacher.status ?? null,
});

const selectedUserId = ref<number | null>(props.teacher.user?.id ?? null);
const selectedStatus = ref<string | null>(props.teacher.status ?? null);
const userError = ref<string | undefined>();
const { errorMessage, setError, resetError } = useErrorMessage();
const isSyncingFromProps = ref(false);

const availabilities = ref<TeacherAvailabilityInput[]>(
  props.teacher.availabilities?.map((a) => ({
    id: a.id,
    day_id_enum: a.day_id_enum,
    available_from: a.available_from,
    available_to: a.available_to,
    week_id: a.week_id,
    week_ids: a.week_ids,
    is_recurring: a.is_recurring ?? a.week_id === null,
    kind: a.kind ?? 'UNAVAILABLE',
    nature: a.nature ?? 'STRICT',
    series_id: a.series_id ?? null,
  })) || [],
);

const weekOptions = ref<SelectOption[]>([]);

onMounted(async () => {
  try {
    const { data } = await api.get<Week[]>(`/years/${props.yearId}/weeks`);
    if (data?.length) {
      weekOptions.value = data.map((w) => ({
        label: `Semaine ${w.number}`,
        value: w.id,
      }));
      return;
    }
  } catch {
    // Repli sur 52 semaines si le chargement échoue
  }
  weekOptions.value = Array.from({ length: 52 }, (_, i) => ({
    label: `Semaine ${i + 1}`,
    value: i + 1,
  }));
});

const userOptions = computed<SelectOption[]>(() =>
  props.users.map((user) => ({ label: user.username, value: user.id })),
);

const statusOptions = ref<SelectOption[]>([
  { label: 'Non défini', value: null },
  { label: 'Chercheur', value: 'RESEARCHER' },
  { label: 'Intervenant', value: 'CONTRACTOR' },
  { label: 'Poste', value: 'STAFF' },
  { label: 'Autre', value: 'OTHER' },
]);

watch(
  () => props.teacher,
  (teacher) => {
    isSyncingFromProps.value = true;
    editedTeacher.id = teacher.id;
    editedTeacher.user = teacher.user;
    editedTeacher.status = teacher.status;
    selectedUserId.value = teacher.user?.id ?? null;
    selectedStatus.value = teacher.status ?? null;
    userError.value = undefined;
    availabilities.value =
      teacher.availabilities?.map((a) => ({
        id: a.id,
        day_id_enum: a.day_id_enum,
        available_from: a.available_from,
        available_to: a.available_to,
        week_id: a.week_id,
        week_ids: a.week_ids,
        is_recurring: a.is_recurring ?? a.week_id === null,
        kind: a.kind ?? 'UNAVAILABLE',
        nature: a.nature ?? 'STRICT',
        series_id: a.series_id ?? null,
      })) || [];
    isSyncingFromProps.value = false;
  },
  { deep: true },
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
  { deep: true },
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
    emit('edited');
  }
});

watch(selectedStatus, (value) => {
  const parsed = teacherStatusSchema.safeParse(value);
  editedTeacher.status = parsed.success ? parsed.data : null;
  if (!isSyncingFromProps.value) {
    emit('edited');
  }
});

const handleEdit = async () => {
  resetError();
  try {
    const conflict = validateAvailabilitiesList(
      availabilities.value.map((a) => ({ ...fromLegacyAvailability(a), weekIds: a.week_ids })),
    );
    if (conflict) {
      setError(new Error(conflict.reason));
      return;
    }

    const cleanedAvailabilities = availabilities.value.map(
      ({
        day_id_enum,
        available_from,
        available_to,
        week_id,
        week_ids,
        is_recurring,
        kind,
        nature,
        series_id,
      }) => ({
        day_id_enum,
        available_from,
        available_to,
        week_id,
        week_ids,
        is_recurring: is_recurring ?? week_id === null,
        kind,
        nature,
        series_id,
      }),
    );

    const dataToSend = {
      ...editedTeacher,
      availabilities: cleanedAvailabilities,
    };

    await teacherService.updateTeacher(dataToSend);
    emit('successfullyEdited', { ...editedTeacher });
  } catch (error) {
    console.error('Erreur lors de la mise à jour:', error);
    setError(error);
  }
};

const handleAvailabilitiesUpdate = (newAvailabilities: TeacherAvailabilityInput[]) => {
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
    emit('successfullyDeleted', props.teacher.id);
  } catch (error) {
    setError(error);
  }
};
</script>

<template>
  <div class="flex flex-col gap-6">
    <form :id="formId" class="flex flex-col gap-4" @submit.prevent="handleEdit">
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
    </form>

    <TeacherAvailabilities
      :availabilities="availabilities"
      :weeks="weekOptions"
      @update:availabilities="handleAvailabilitiesUpdate"
      @edited="emit('edited')"
    />

    <FormActions>
      <FormButton
        type="submit"
        :form="formId"
        class="bg-green-500 hover:bg-green-600 text-white w-full sm:w-auto transition-colors"
      >
        Sauvegarder
      </FormButton>
      <FormButton
        class="bg-red-500 hover:bg-red-600 text-white w-full sm:w-auto transition-colors"
        @click="showDeleteConfirmationPopup"
      >
        Supprimer
      </FormButton>
    </FormActions>
    <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetError" />
    <DeleteConfirmationPopup
      :show="isDeleteConfirmationPopupVisible"
      @delete="handleDelete"
      @cancel="hideDeleteConfirmationPopup"
    />
  </div>
</template>
