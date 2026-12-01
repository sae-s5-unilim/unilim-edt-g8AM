<script setup lang="ts">
import FormField from '@/ui/form/FormField.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { FormInputType, SelectOption } from '@/types/models/utils';
import { reactive, ref, computed, watch } from 'vue';
import { User } from '@/types/models/teachers';
import { categoryOptions } from '@/features/teachers/serviceAdjustments';
import { accountOptions, availableAccountsHint } from '@/features/teachers/teacherAccounts';
import { useYearsStore } from '@/stores/yearsStore';
import { useTeacherCategories } from '@/features/teachers/useTeacherCategories';
import { useTeacherService } from '@/services/teacherService';
import { MESSAGES } from '@/constants';
import { useErrorMessage } from '@/composables/useErrorMessage';

const teacherService = useTeacherService();

const props = defineProps<{
  yearId: number;
  users: User[];
}>();

const emit = defineEmits(['successfullyAdded', 'edited']);

const teacher = reactive<{ user: User | null; categoryId: number | null }>({
  user: props.users?.[0] ?? null,
  categoryId: null,
});

const selectedUserId = ref<number | null>(props.users?.[0]?.id ?? null);
const selectedCategoryId = ref<number | null>(null);
const { categories, error: categoriesError } = useTeacherCategories();
const userError = ref<string | undefined>();
const { errorMessage, setError, resetError } = useErrorMessage();

const yearsStore = useYearsStore();
const userOptions = computed<SelectOption[]>(() => accountOptions(props.users ?? []));
const userHint = computed(() =>
  availableAccountsHint(
    props.users?.length ?? 0,
    yearsStore.years.find((year) => year.id === props.yearId)?.name ?? null,
  ),
);

const categorySelectOptions = computed<SelectOption[]>(() => categoryOptions(categories.value));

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

watch(selectedCategoryId, (value) => {
  teacher.categoryId = value;
  emit('edited');
});

const handleAdd = () => {
  if (!teacher.user) {
    userError.value = MESSAGES.DEFAULT_ERROR_MESSAGE;
    return;
  }

  resetError();
  teacherService
    .addTeacher(props.yearId, { user: teacher.user, categoryId: teacher.categoryId })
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
      :hint="userHint"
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
    <FormActions>
      <FormButton
        type="submit"
        :disabled="!props.users?.length"
        class="bg-green-500 hover:bg-green-600 text-white w-full sm:w-auto transition-colors"
      >
        Ajouter
      </FormButton>
    </FormActions>
  </form>
  <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetError" />
</template>
