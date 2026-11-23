<script setup lang="ts">
import Popup from '@/ui/popup/Popup.vue';
import FormButton from '@/ui/FormButton.vue';
import BaseTeacherForm from '@/features/teachers/BaseTeacherForm.vue';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import type { Teacher } from '@/types/models/teachers';
import { ref, watch } from 'vue';
import { useTeacherService } from '@/services/teacherService';

const props = defineProps<{
  initialValues: Teacher;
}>();

const emit = defineEmits(['close', 'update', 'delete']);

const teacherService = useTeacherService();

const formData = ref<Teacher>({ ...props.initialValues });
const showConfirmation = ref({ delete: false, close: false });
const hasChanges = ref(false);

watch(
  formData,
  (newValue) => {
    hasChanges.value =
      newValue.firstname !== props.initialValues.firstname ||
      newValue.lastname !== props.initialValues.lastname;
  },
  { deep: true },
);

const closePopup = () => {
  if (hasChanges.value) {
    showConfirmation.value.close = true;
  } else {
    emit('close');
  }
};

const handlers = {
  delete: () => (showConfirmation.value.delete = true),
  submit: () => emit('update', formData.value),

  confirmationCancel: () => (showConfirmation.value.close = false),
  confirmationClose: () => {
    showConfirmation.value.close = false;
    emit('close');
  },

  deleteClose: () => (showConfirmation.value.delete = false),
  deleteCancel: () => (showConfirmation.value.delete = false),
  deleteConfirm: () => {
    showConfirmation.value.delete = false;
    teacherService
      .deleteTeacher(formData.value.id)
      .then(() => {
        emit('delete', formData.value.id);
        emit('close');
      })
      .catch((error) => {
        console.error('Erreur lors de la suppression de l’enseignant :', error);
      });
  },
};
</script>

<template>
  <div class="fixed inset-0" style="z-index: 1000">
    <Popup title="Modifier un enseignant" :show="true" custom-class="max-w-md" @close="closePopup">
      <BaseTeacherForm v-model="formData" @submit="handlers.submit">
        <template #actions>
          <div class="flex gap-4 justify-end">
            <FormButton
              class="bg-red-500 hover:bg-red-600 text-white transition-colors"
              @click="handlers.delete"
            >
              Supprimer
            </FormButton>
            <FormButton
              type="submit"
              class="bg-green-500 hover:bg-green-600 text-white transition-colors"
            >
              Sauvegarder
            </FormButton>
          </div>
        </template>
      </BaseTeacherForm>
    </Popup>

    <DeleteConfirmationPopup
      v-if="showConfirmation.delete"
      :show="showConfirmation.delete"
      class="fixed inset-0"
      style="z-index: 1100"
      @close="handlers.deleteClose"
      @cancel="handlers.deleteCancel"
      @delete="handlers.deleteConfirm"
    />

    <CloseWithoutSaveConfirmationPopup
      v-if="showConfirmation.close"
      :show="showConfirmation.close"
      class="fixed inset-0"
      style="z-index: 1100"
      @close="handlers.confirmationClose"
      @cancel="handlers.confirmationCancel"
    />
  </div>
</template>
