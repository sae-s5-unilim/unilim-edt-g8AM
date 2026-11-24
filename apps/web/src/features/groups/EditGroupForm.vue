<script setup lang="ts">
/**
 * A script setup for a component that allows the user to edit a group.
 *
 * It emits a "successfullyEdited" event with the edited group as argument when the
 * edition is successful.
 *
 * It emits an "edited" event when the user has changed the group's name.
 *
 * It uses the yearId and group props to determine the year and group to edit.
 */
import FormField from '@/ui/form/FormField.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import { Group } from '@/types/models/groups';
import { MESSAGES } from '@/constants';
import { reactive, ref, watch } from 'vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { useGroupService } from '@/services/groups/groupService';
import { useErrorMessage } from '@/composables/useErrorMessage';

const props = defineProps<{ group: Group }>();

const emit = defineEmits(['successfullyEdited', 'edited']);

const groupService = useGroupService();

const editedGroup = reactive<Group>({ ...props.group });
const nameError = ref<string | undefined>();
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
  { deep: true },
);

watch(
  () => editedGroup.name,
  () => {
    nameError.value = undefined;
    if (!isSyncingFromProps.value) {
      emit('edited');
    }
  },
);

const handleEdit = () => {
  if (editedGroup.name.trim() === '') {
    nameError.value = MESSAGES.EMPTY_GROUP_NAME_ERROR_MESSAGE;
    return;
  }
  resetError();
  groupService
    .updateGroup({ ...editedGroup })
    .then((returnedGroup) => emit('successfullyEdited', returnedGroup))
    .catch((error) => setError(error));
};

const handleToggleArchive = () => {
  resetError();
  groupService
    .updateGroup({ id: editedGroup.id, archived: !editedGroup.archived })
    .then((returnedGroup) => emit('successfullyEdited', returnedGroup))
    .catch((error) => setError(error));
};
</script>

<template>
  <form class="flex flex-col gap-6" @submit.prevent="handleEdit">
    <FormField
      v-model="editedGroup.name"
      name="name"
      label="Nom du groupe"
      :error="nameError"
      required
    />
    <FormActions>
      <FormButton
        type="button"
        class="bg-amber-500 hover:bg-amber-600 text-white w-full sm:w-auto transition-colors"
        @click="handleToggleArchive"
      >
        {{ editedGroup.archived ? 'Désarchiver' : 'Archiver' }}
      </FormButton>
      <FormButton
        type="submit"
        class="bg-green-500 hover:bg-green-600 text-white w-full sm:w-auto transition-colors"
      >
        Sauvegarder
      </FormButton>
    </FormActions>
  </form>
  <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetError" />
</template>
