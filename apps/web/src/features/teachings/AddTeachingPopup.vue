<script setup lang="ts">
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import { onMounted, ref } from 'vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import AddTeachingForm from '@/features/teachings/AddTeachingForm.vue';
import { usePeriodService } from '@/services/periodsService';
import { Period, PeriodType } from '@/types/models/periods';
import type { Teaching } from '@/types/models/teachings';

const props = defineProps<{ yearId: number }>();

const emit = defineEmits(['cancel', 'successfullyAdded']);

const isCloseWithoutSaveConfirmationPopupVisible = ref(false);
const hasBeenEdited = ref<boolean>(false);
const periods = ref<Period[] | undefined>();
const periodsType = ref<PeriodType | undefined>();

onMounted(() => fetchPeriods());

const showCloseWithoutSaveConfirmationPopup = () => {
  isCloseWithoutSaveConfirmationPopupVisible.value = true;
};

const hideCloseWithoutSaveConfirmationPopup = () => {
  isCloseWithoutSaveConfirmationPopupVisible.value = false;
};

const handleCancel = () =>
  hasBeenEdited.value ? showCloseWithoutSaveConfirmationPopup() : emit('cancel');

const handleCloseWithoutSaving = () => {
  hideCloseWithoutSaveConfirmationPopup();
  emit('cancel');
};

const handleHasBeenEdited = () => {
  hasBeenEdited.value = true;
};

const handleSuccessfullyAdded = (teaching: Teaching) => {
  hasBeenEdited.value = false;
  emit('successfullyAdded', teaching);
};

const fetchPeriods = async () => {
  periods.value = await usePeriodService().getPeriods(props.yearId);
  periodsType.value = periods.value[0]?.type;
};
</script>

<template>
  <Popup title="Ajouter un enseignement" :show="true" @close="handleCancel">
    <AddTeachingForm
      v-if="periods !== undefined && periodsType !== undefined"
      :periods
      :periods-type
      :year-id
      @successfully-added="handleSuccessfullyAdded"
      @edited="handleHasBeenEdited"
    />
    <div v-else class="w-full flex justify-center">
      <div>Chargement...</div>
    </div>
  </Popup>
  <CloseWithoutSaveConfirmationPopup
    v-if="isCloseWithoutSaveConfirmationPopupVisible"
    :show="true"
    @close="handleCloseWithoutSaving"
    @cancel="hideCloseWithoutSaveConfirmationPopup"
  />
</template>
