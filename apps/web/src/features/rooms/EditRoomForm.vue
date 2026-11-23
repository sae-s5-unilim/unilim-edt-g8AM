<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue';
import type { Week } from '@unilim-edt/shared';
import { api } from '@/api/client';
import FormField from '@/ui/form/FormField.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import RoomAvailabilities from '@/features/rooms/RoomAvailabilities.vue';
import { FormInputType, SelectOption } from '@/types/models/utils';
import { useRoomService } from '@/services/roomService';
import { RoomUpdateInput, RoomAvailabilityInput } from '@/types/models/rooms';
import { MESSAGES } from '@/constants';
import { useErrorMessage } from '@/composables/useErrorMessage';
import { validateAvailabilitiesList } from '@unilim-edt/shared';
import { fromLegacyAvailability } from '@/services/adapters';

const roomService = useRoomService();

const props = defineProps<{
  roomId: number;
  /** Année des plages affichées ; par défaut, la première année. */
  yearId?: number;
}>();

const emit = defineEmits(['successfullyEdited', 'successfullyDeleted', 'edited']);

const formId = useId();

const room = ref<RoomUpdateInput | null>(null);
const { errorMessage, setError, resetError } = useErrorMessage();
const nameError = ref<string | undefined>();
const isDeleteConfirmationPopupVisible = ref(false);
const hasLoadedInitialValue = ref(false);

const availabilities = ref<RoomAvailabilityInput[]>([]);
const weekOptions = ref<SelectOption[]>([]);

onMounted(async () => {
  try {
    const yearId = props.yearId ?? (await api.get<{ id: number }[]>('/years')).data[0]?.id;
    if (!yearId) return;
    const { data } = await api.get<Week[]>(`/years/${yearId}/weeks`);
    weekOptions.value = (data || []).map((w) => ({
      label: `Semaine ${w.number}`,
      value: w.id,
    }));
  } catch {
    weekOptions.value = [];
  }
});

const nameField = computed({
  get: () => room.value?.name ?? '',
  set: (value: string) => {
    if (!room.value) {
      return;
    }
    nameError.value = undefined;
    if (room.value.name === value) {
      return;
    }
    room.value.name = value;
    if (hasLoadedInitialValue.value) {
      emit('edited');
    }
  },
});

const numericField = (field: keyof Omit<RoomUpdateInput, 'name' | 'availabilities'>) =>
  computed<number | null>({
    get: () => room.value?.[field] ?? 0,
    set: (value) => {
      if (!room.value) {
        return;
      }
      const numericValue = Number(value ?? 0);
      const safeValue = Number.isNaN(numericValue) ? 0 : Math.max(0, numericValue);
      if (room.value[field] === safeValue) {
        return;
      }
      room.value[field] = safeValue;
      if (hasLoadedInitialValue.value) {
        emit('edited');
      }
    },
  });

const seatCapacityField = numericField('seat_capacity');
const computerCapacityField = numericField('computer_capacity');
const examCapacityField = numericField('exam_capacity');

const loadRoom = async () => {
  try {
    const response = await roomService.getRoom(props.roomId, props.yearId);
    room.value = {
      id: response.id,
      name: response.name,
      seat_capacity: response.seat_capacity,
      computer_capacity: response.computer_capacity,
      exam_capacity: response.exam_capacity,
    };

    availabilities.value =
      response.availabilities?.map((a) => ({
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

    hasLoadedInitialValue.value = true;
  } catch (error) {
    setError(error);
  }
};

onMounted(loadRoom);

const hideDeleteConfirmationPopup = () => (isDeleteConfirmationPopupVisible.value = false);

const handleAvailabilitiesUpdate = (newAvailabilities: RoomAvailabilityInput[]) => {
  availabilities.value = newAvailabilities;
  if (hasLoadedInitialValue.value) {
    emit('edited');
  }
};

const handleEdit = () => {
  if (!room.value) {
    return;
  }

  if (room.value.name.trim() === '') {
    nameError.value = MESSAGES.EMPTY_ROOM_NAME_ERROR_MESSAGE;
    return;
  }

  resetError();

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
    ...room.value,
    availabilities: cleanedAvailabilities,
  };

  roomService
    .updateRoom(dataToSend, props.yearId)
    .then((updatedRoom) => emit('successfullyEdited', updatedRoom))
    .catch((error) => setError(error));
};

const handleDelete = () => {
  if (!room.value) {
    return;
  }

  resetError();

  roomService
    .deleteRoom(room.value.id)
    .then(() => {
      hideDeleteConfirmationPopup();
      emit('successfullyDeleted', room.value!.id);
    })
    .catch((error) => setError(error));
};
</script>

<template>
  <div v-if="room" class="flex flex-col gap-6">
    <form :id="formId" class="flex flex-col gap-6" @submit.prevent="handleEdit">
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
    </form>

    <RoomAvailabilities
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
    </FormActions>
    <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetError" />
    <DeleteConfirmationPopup
      :show="isDeleteConfirmationPopupVisible"
      @delete="handleDelete"
      @cancel="hideDeleteConfirmationPopup"
    />
  </div>
  <div v-else class="flex justify-center">Chargement...</div>
</template>
