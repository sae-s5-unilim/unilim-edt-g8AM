<script setup lang="ts">
/**
 * Script setup for the add subgroup popup.
 *
 * This popup is used to add a new subgroup. It contains a form to enter the
 * subgroup's name and year, and a button to save the subgroup. When the user
 * clicks on the button, the popup emits a "success" event with the subgroup's
 * details.
 *
 * The popup also contains a "cancel" button that emits a "cancel" event when
 * clicked.
 *
 * If the user has made changes to the form but has not saved them, a confirmation
 * popup is shown when the user clicks on the "cancel" button. If the user
 * confirms, the popup emits a "cancel" event. If the user cancels, the
 * confirmation popup is hidden.
 */
import { ref } from 'vue';
import AddSubgroupForm from '@/features/groups/AddSubgroupForm.vue';
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import { useSubgroupWords } from '@/features/groups/subgroupLabel';

defineProps<{ groupId: number }>();

const words = useSubgroupWords();

const emit = defineEmits(['cancel', 'successfullyAdded']);

const isCloseWithoutSaveConfirmationPopupVisible = ref<boolean>(false);
const hasBeenEdited = ref<boolean>(false);

const showCloseWithoutSaveConfirmationPopup = () =>
  (isCloseWithoutSaveConfirmationPopupVisible.value = true);

const hideCloseWithoutSaveConfirmationPopup = () =>
  (isCloseWithoutSaveConfirmationPopupVisible.value = false);

const handleCancel = () =>
  hasBeenEdited.value ? showCloseWithoutSaveConfirmationPopup() : emit('cancel');

const handleCloseWithoutSaving = () => {
  hideCloseWithoutSaveConfirmationPopup();
  emit('cancel');
};

const handleHasBeenEdited = () => {
  hasBeenEdited.value = true;
};
</script>

<template>
  <Popup :title="`Ajouter un ${words.lower}`" :show="true" @close="handleCancel">
    <AddSubgroupForm
      :group-id
      @successfully-added="$emit('successfullyAdded', $event)"
      @edited="handleHasBeenEdited"
    />
  </Popup>
  <CloseWithoutSaveConfirmationPopup
    :show="isCloseWithoutSaveConfirmationPopupVisible"
    @close="handleCloseWithoutSaving"
    @cancel="hideCloseWithoutSaveConfirmationPopup"
  />
</template>
