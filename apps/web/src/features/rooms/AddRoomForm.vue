<script setup lang="ts">
import FormField from '@/ui/form/FormField.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { FormInputType } from '@/types/models/utils';
import { useRoomService } from '@/services/roomService';
import { RoomInput } from '@/types/models/rooms';
import { computed, reactive, ref } from 'vue';
import { MESSAGES } from '@/constants';
import { useErrorMessage } from '@/composables/useErrorMessage';

const roomService = useRoomService();

const emit = defineEmits(['successfullyAdded', 'edited']);

const room = reactive<RoomInput>({
  name: '',
  seat_capacity: 0,
  computer_capacity: 0,
  exam_capacity: 0,
});

const { errorMessage, setError, resetError } = useErrorMessage();
const nameError = ref<string | undefined>();

const nameField = computed({
  get: () => room.name,
  set: (value: string) => {
    nameError.value = undefined;
    room.name = value;
    emit('edited');
  },
});

// Seules les capacités sont numériques : `availabilities` est une liste, la laisser passer
// ici casserait le type du champ.
type NumericRoomField = keyof Omit<RoomInput, 'name' | 'availabilities'>;

const numericField = (field: NumericRoomField) =>
  computed<number | null>({
    get: () => room[field],
    set: (value) => {
      const numericValue = value ?? 0;
      const safeValue = Number.isNaN(Number(numericValue)) ? 0 : Math.max(0, Number(numericValue));
      if (room[field] !== safeValue) {
        room[field] = safeValue;
        emit('edited');
      }
    },
  });

const seatCapacityField = numericField('seat_capacity');
const computerCapacityField = numericField('computer_capacity');
const examCapacityField = numericField('exam_capacity');

const handleAdd = () => {
  if (room.name.trim() === '') {
    nameError.value = MESSAGES.EMPTY_ROOM_NAME_ERROR_MESSAGE;
    return;
  }

  resetError();
  roomService
    .addRoom(room)
    .then((returnedRoom) => emit('successfullyAdded', returnedRoom))
    .catch((error) => setError(error));
};
</script>

<template>
  <form class="flex flex-col gap-6" @submit.prevent="handleAdd">
    <FormField
      v-model="nameField"
      name="name"
      label="Nom de la salle"
      :error="nameError"
      required
    />
    <FormField
      v-model="seatCapacityField"
      name="seat_capacity"
      label="Capacité assise"
      :type="FormInputType.NUMBER"
      min="0"
    />
    <FormField
      v-model="computerCapacityField"
      name="computer_capacity"
      label="Postes informatiques"
      :type="FormInputType.NUMBER"
      min="0"
    />
    <FormField
      v-model="examCapacityField"
      name="exam_capacity"
      label="Capacité examen"
      :type="FormInputType.NUMBER"
      min="0"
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
