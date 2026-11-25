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
import FormField from '@/ui/form/FormField.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import { Subgroup } from '@/types/models/groups';
import { MESSAGES } from '@/constants';
import { reactive, ref, watch } from 'vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { useSubgroupService } from '@/services/groups/subgroupService';
import { useErrorMessage } from '@/composables/useErrorMessage';
import { useSubgroupWords } from '@/features/groups/subgroupLabel';
import { FormInputType } from '@/types/models/utils';

const props = defineProps<{ subgroup: Subgroup }>();

const emit = defineEmits(['successfullyEdited', 'edited']);

const subgroupService = useSubgroupService();
const editedSubgroup = reactive<Subgroup>({ ...props.subgroup });
const nameError = ref<string | undefined>();
const studentsCountError = ref<string | undefined>();
const isSyncingFromProps = ref(false);

const words = useSubgroupWords();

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
  { deep: true },
);

watch(
  () => editedSubgroup.name,
  () => {
    nameError.value = undefined;
    if (!isSyncingFromProps.value) {
      emit('edited');
    }
  },
);

watch(
  () => editedSubgroup.students_count,
  () => {
    studentsCountError.value = undefined;
    if (!isSyncingFromProps.value) {
      emit('edited');
    }
  },
);

const handleEdit = () => {
  if (editedSubgroup.name.trim() === '') {
    nameError.value = words.value.emptyNameMessage;
    return;
  }
  const studentsCountValue = Number(editedSubgroup.students_count);
  if (Number.isNaN(studentsCountValue) || studentsCountValue <= 0) {
    studentsCountError.value = MESSAGES.INVALID_SUBGROUP_STUDENTS_COUNT_ERROR_MESSAGE;
    return;
  }
  resetError();
  subgroupService
    .updateSubgroup(editedSubgroup.id, {
      name: editedSubgroup.name,
      students_count: studentsCountValue,
    })
    .then((returnedSubgroup) => emit('successfullyEdited', returnedSubgroup))
    .catch((error) => setError(error));
};

const handleToggleArchive = () => {
  resetError();
  subgroupService
    .updateSubgroup(editedSubgroup.id, { archived: !editedSubgroup.archived })
    .then((returnedSubgroup) => emit('successfullyEdited', returnedSubgroup))
    .catch((error) => setError(error));
};
</script>

<template>
  <form class="flex flex-col gap-6" @submit.prevent="handleEdit">
    <FormField
      v-model="editedSubgroup.name"
      name="name"
      :label="words.nameFieldLabel"
      :error="nameError"
      required
    />
    <FormField
      v-model="editedSubgroup.students_count"
      name="students_count"
      label="Nombre d'étudiants"
      :type="FormInputType.NUMBER"
      :error="studentsCountError"
      min="1"
      required
    />
    <FormActions>
      <FormButton
        type="button"
        class="bg-amber-500 hover:bg-amber-600 text-white w-full sm:w-auto transition-colors"
        @click="handleToggleArchive"
      >
        {{ editedSubgroup.archived ? 'Désarchiver' : 'Archiver' }}
      </FormButton>
      <FormButton
        type="submit"
        class="bg-green-500 hover:bg-green-600 text-white w-full sm:w-auto transition-colors"
      >
        Sauvegarder
      </FormButton>
    </FormActions>
  </form>
  <ErrorPopup v-if="errorMessage" :message="errorMessage" @close="resetError" />
</template>
