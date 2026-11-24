<script setup lang="ts">
import FormField from '@/ui/form/FormField.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import TeacherAvailabilities from '@/features/teachers/TeacherAvailabilities.vue';
import ServiceAdjustmentsEditor from '@/features/teachers/ServiceAdjustmentsEditor.vue';
import { categoryOptions } from '@/features/teachers/serviceAdjustments';
import { useTeacherCategories } from '@/features/teachers/useTeacherCategories';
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
import { validateAvailabilitiesList, type Week } from '@unilim-edt/shared';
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
  categoryId: props.teacher.category?.id ?? null,
});

const selectedUserId = ref<number | null>(props.teacher.user?.id ?? null);
const selectedCategoryId = ref<number | null>(props.teacher.category?.id ?? null);
const { categories, error: categoriesError } = useTeacherCategories();
const categorySelectOptions = computed<SelectOption[]>(() => categoryOptions(categories.value));
/** Catégorie choisie, pour le calcul des heures dues avant même de sauvegarder. */
const selectedCategory = computed(
  () => categories.value.find((c) => c.id === selectedCategoryId.value) ?? null,
);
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

watch(
  () => props.teacher,
  (teacher) => {
    isSyncingFromProps.value = true;
    editedTeacher.id = teacher.id;
    editedTeacher.user = teacher.user;
    editedTeacher.categoryId = teacher.category?.id ?? null;
    selectedUserId.value = teacher.user?.id ?? null;
    selectedCategoryId.value = teacher.category?.id ?? null;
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

watch(selectedCategoryId, (value) => {
  editedTeacher.categoryId = value;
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
        v-model="selectedCategoryId"
        name="category_id"
        label="Catégorie"
        :type="FormInputType.SELECT"
        :options="categorySelectOptions"
        :error="categoriesError ?? undefined"
      />
    </form>

    <ServiceAdjustmentsEditor :teacher-id="props.teacher.id" :category="selectedCategory" />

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
