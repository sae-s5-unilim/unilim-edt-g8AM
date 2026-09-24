<script setup lang="ts">
import Popup from '../Popup/Popup.vue';
import FormButton from '@/Components/FormButton.vue';
import BaseTeachingForm from '@/Components/Popup/BaseTeachingPopup.vue';
import CloseWithoutSaveConfirmationPopup from '@/Components/CloseWithoutSaveConfirmationPopup.vue';
import type { Teaching } from '@/types/models/teachings';
import { ref, watch } from 'vue';

const emit = defineEmits(['close', 'add']);

const formData = ref<Partial<Teaching>>({
  name: '',
  apogee_code: '',
  initial_cm: 0,
  initial_td: 0,
  initial_tp: 0,
  continuing_cm: 0,
  continuing_td: 0,
  continuing_tp: 0
});

const showCloseConfirmation = ref(false);
const hasChanges = ref(false);

watch(formData, (newValue) => {
  hasChanges.value = newValue.name !== '' || 
                     newValue.apogee_code !== '' ||
                     newValue.initial_cm !== 0 ||
                     newValue.initial_td !== 0 ||
                     newValue.initial_tp !== 0 ||
                     newValue.continuing_cm !== 0 ||
                     newValue.continuing_td !== 0 ||
                     newValue.continuing_tp !== 0;
}, { deep: true });

const closePopup = () => {
  if (hasChanges.value) {
    showCloseConfirmation.value = true;
  } else {
    emit('close');
  }
};

const handlers = {
  submit: () => emit('add', formData.value),
  confirmationClose: () => showCloseConfirmation.value = false,
  confirmationCancel: () => showCloseConfirmation.value = false,
  confirmationConfirm: () => {
    showCloseConfirmation.value = false;
    emit('close');
  }
};
</script>

<template>
  <div class="fixed inset-0" style="z-index: 1000">
    <Popup 
      title="Ajouter une ressource" 
      :show="true"
      custom-class="max-w-md"
      @close="closePopup"
    >
      <BaseTeachingForm v-model="formData">
        <template #actions>
          <div class="flex justify-end">
            <FormButton class="bg-green-500 text-white" @click="handlers.submit">
              Ajouter
            </FormButton>
          </div>
        </template>
      </BaseTeachingForm>
    </Popup>

    <CloseWithoutSaveConfirmationPopup
      v-if="showCloseConfirmation"
      :show="showCloseConfirmation"
      class="fixed inset-0"
      style="z-index: 1100"
      @close="handlers.confirmationClose"
      @cancel="handlers.confirmationCancel"
      @confirm="handlers.confirmationConfirm"
    />
  </div>
</template>