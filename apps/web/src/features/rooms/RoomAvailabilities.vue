<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RoomAvailabilityInput } from '@/types/models/rooms';
import FormField from '@/ui/form/FormField.vue';
import { FormInputType, SelectOption } from '@/types/models/utils';
import FormButton from '@/ui/FormButton.vue';
import { findAvailabilityConflict, validateAvailabilitiesList } from '@unilim-edt/shared';
import { fromLegacyAvailability } from '@/services/adapters';

const props = defineProps<{
  availabilities: RoomAvailabilityInput[];
  weeks: SelectOption[];
}>();

const emit = defineEmits(['update:availabilities', 'edited']);

const localAvailabilities = ref<RoomAvailabilityInput[]>([...props.availabilities]);
const editingIndex = ref<number | null>(null);
const isEditing = ref<boolean>(false);
const isNewAvailability = ref<boolean>(false);
const backupAvailability = ref<RoomAvailabilityInput | null>(null);

const hasErrorAvailability = ref(false);
const errorAvailability = ref('');
const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const tableConflict = computed(() => {
  const itemsToCheck =
    isEditing.value && isNewAvailability.value && editingIndex.value !== null
      ? localAvailabilities.value.filter((_, idx) => idx !== editingIndex.value)
      : localAvailabilities.value;
  return validateAvailabilitiesList(itemsToCheck.map(fromLegacyAvailability));
});

const emitUpdate = () => {
  let timeError: boolean = false;
  localAvailabilities.value.forEach((availability) => {
    const startHour: string = availability['available_from'];
    const endHour: string = availability['available_to'];
    if (toMinutes(startHour) > toMinutes(endHour)) {
      timeError = true;
      return;
    }
  });
  if (timeError) {
    hasErrorAvailability.value = true;
    errorAvailability.value = 'Il y a une erreur dans les heures données';
    return;
  }
  const conflict = validateAvailabilitiesList(
    localAvailabilities.value.map(fromLegacyAvailability),
  );
  if (conflict) {
    hasErrorAvailability.value = true;
    errorAvailability.value = conflict.reason;
    return;
  }
  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  emit('update:availabilities', localAvailabilities.value);
  emit('edited');
};

watch(
  () => props.availabilities,
  (newAvailabilities) => {
    if (!isEditing.value) {
      localAvailabilities.value = [...newAvailabilities];
      editingIndex.value = null;
    }
  },
  { deep: true },
);

const daysOfWeek: SelectOption[] = [
  { label: 'Lundi', value: '0' },
  { label: 'Mardi', value: '1' },
  { label: 'Mercredi', value: '2' },
  { label: 'Jeudi', value: '3' },
  { label: 'Vendredi', value: '4' },
  { label: 'Samedi', value: '5' },
];

const natureOptions: SelectOption[] = [
  { label: 'Stricte (bloquante)', value: 'STRICT' },
  { label: 'Souhaitée (flexible)', value: 'FLEXIBLE' },
];

const addAvailability = () => {
  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  const newAvailability: RoomAvailabilityInput = {
    day_id_enum: '0',
    available_from: '08:00',
    available_to: '18:00',
    week_id: null, // par défaut récurrente
    is_recurring: true,
    nature: 'STRICT',
  };
  localAvailabilities.value.push(newAvailability);
  editingIndex.value = localAvailabilities.value.length - 1;
  isEditing.value = true;
  isNewAvailability.value = true;
  backupAvailability.value = null;
};

const editAvailability = (index: number) => {
  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  editingIndex.value = index;
  isEditing.value = true;
  isNewAvailability.value = false;
  if (!localAvailabilities.value[index].nature) {
    localAvailabilities.value[index].nature = 'STRICT';
  }
  backupAvailability.value = { ...localAvailabilities.value[index] };
};

const cancelEdit = () => {
  if (editingIndex.value !== null) {
    if (isNewAvailability.value) {
      localAvailabilities.value.splice(editingIndex.value, 1);
      emitUpdate();
    } else if (backupAvailability.value !== null) {
      localAvailabilities.value[editingIndex.value] = { ...backupAvailability.value };
    }
  }
  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  editingIndex.value = null;
  isEditing.value = false;
  isNewAvailability.value = false;
  backupAvailability.value = null;
};

const saveEdit = () => {
  emitUpdate();
  if (hasErrorAvailability.value) {
    return;
  }
  editingIndex.value = null;
  isEditing.value = false;
  isNewAvailability.value = false;
  backupAvailability.value = null;
};

const setPreset = (from: string, to: string) => {
  if (editingIndex.value !== null && localAvailabilities.value[editingIndex.value]) {
    localAvailabilities.value[editingIndex.value].available_from = from;
    localAvailabilities.value[editingIndex.value].available_to = to;
  }
};

const removeAvailability = (index: number) => {
  localAvailabilities.value.splice(index, 1);
  if (editingIndex.value === index) {
    editingIndex.value = null;
    isEditing.value = false;
  } else if (editingIndex.value !== null && editingIndex.value > index) {
    editingIndex.value--;
  }
  emitUpdate();
};

const toggleRecurring = (index: number) => {
  const availability = localAvailabilities.value[index];
  availability.is_recurring = !availability.is_recurring;

  if (availability.is_recurring) {
    availability.week_id = null;
  } else {
    availability.week_id = (props.weeks[0]?.value as number) ?? null;
  }

  emitUpdate();
};

const submitAvailability = (isRecurring: boolean) => {
  if (editingIndex.value === null) return;
  const current = localAvailabilities.value[editingIndex.value];
  if (!current) return;

  const startTime = current.available_from;
  const endTime = current.available_to;
  const day = current.day_id_enum;
  const week = current.week_id;

  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  if (toMinutes(startTime) >= toMinutes(endTime) || !startTime || !endTime) {
    hasErrorAvailability.value = true;
    errorAvailability.value = "L'heure de fin doit être supérieure à l'heure de début";
    return;
  }
  if (!day) {
    hasErrorAvailability.value = true;
    errorAvailability.value = 'Il y a une erreur dans le jour renseigné';
    return;
  }
  if (!week && !isRecurring) {
    hasErrorAvailability.value = true;
    errorAvailability.value = 'Il y a une erreur dans la semaine renseignée';
    return;
  }

  const currentInterval = fromLegacyAvailability(current);
  const otherIntervals = localAvailabilities.value
    .filter((_, idx) => idx !== editingIndex.value)
    .map(fromLegacyAvailability);

  const conflict = findAvailabilityConflict(currentInterval, otherIntervals);
  if (conflict) {
    hasErrorAvailability.value = true;
    errorAvailability.value = conflict.reason;
    return;
  }

  saveEdit();
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex justify-between items-center">
      <h3 class="text-lg font-semibold">Indisponibilités</h3>
      <FormButton class="bg-blue-500 text-white text-sm px-3 py-1" @click="addAvailability">
        + Ajouter
      </FormButton>
    </div>

    <!-- Alerte en cas de conflit détecté dans la liste -->
    <div
      v-if="tableConflict"
      class="bg-amber-50 border border-amber-300 text-amber-900 px-3 py-2 rounded-lg text-xs flex items-center gap-2"
    >
      <span class="font-semibold">⚠️ Attention :</span>
      <span>{{ tableConflict.reason }}</span>
    </div>

    <div
      v-if="localAvailabilities.length > 0"
      class="overflow-x-auto border border-gray-300 rounded-lg"
    >
      <table class="min-w-full border-collapse text-sm">
        <thead class="bg-gray-100 sticky top-0">
          <tr>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Type</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Nature</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Jour</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Semaine</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Horaire</th>
            <th class="border-b border-gray-300 px-3 py-2 text-center text-xs">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(availability, index) in localAvailabilities"
            :key="index"
            class="hover:bg-gray-50"
          >
            <td class="border-b border-gray-200 px-3 py-2">
              <span
                :class="
                  availability.is_recurring
                    ? 'text-blue-600 font-medium text-xs'
                    : 'text-orange-600 font-medium text-xs'
                "
              >
                {{ availability.is_recurring ? 'Récurrent' : 'Exceptionnel' }}
              </span>
            </td>
            <td class="border-b border-gray-200 px-3 py-2 text-xs">
              <span
                :class="
                  availability.nature === 'FLEXIBLE'
                    ? 'text-purple-700 bg-purple-50 border border-purple-200 rounded px-2 py-0.5 font-medium'
                    : 'text-red-700 bg-red-50 border border-red-200 rounded px-2 py-0.5 font-medium'
                "
              >
                {{ availability.nature === 'FLEXIBLE' ? 'Souhaitée' : 'Stricte' }}
              </span>
            </td>
            <td class="border-b border-gray-200 px-3 py-2 text-xs">
              {{
                daysOfWeek.find((d) => d.value === availability.day_id_enum)?.label ||
                availability.day_id_enum
              }}
            </td>
            <td v-if="availability.is_recurring" class="border-b border-gray-200 px-3 py-2 text-xs">
              -
            </td>
            <td v-else class="border-b border-gray-200 px-3 py-2 text-xs">
              Sem. {{ availability.week_id }}
            </td>
            <td class="border-b border-gray-200 px-3 py-2 text-xs">
              {{ availability.available_from }} - {{ availability.available_to }}
            </td>
            <td class="border-b border-gray-200 px-3 py-2 text-center">
              <div class="flex gap-1 justify-center">
                <FormButton
                  class="bg-blue-500 text-white text-xs px-2 py-1"
                  @click="editAvailability(index)"
                >
                  ✏️
                </FormButton>
                <FormButton
                  class="bg-red-500 text-white text-xs px-2 py-1"
                  @click="removeAvailability(index)"
                >
                  🗑️
                </FormButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="localAvailabilities.length === 0" class="text-gray-500 text-sm italic">
      Aucune indisponibilité définie. Cliquez sur "Ajouter" pour en créer une.
    </div>

    <div
      v-if="editingIndex !== null"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      @click.self="cancelEdit"
    >
      <form
        id="formAvailability"
        class="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg flex flex-col gap-5"
        @click.stop
        @submit.prevent="
          submitAvailability(
            editingIndex !== null
              ? (localAvailabilities[editingIndex].is_recurring ?? false)
              : false,
          )
        "
      >
        <div class="flex flex-col gap-3 pb-3 border-b border-gray-200">
          <h4 class="text-lg font-semibold text-gray-800">
            {{ isNewAvailability ? 'Ajouter une indisponibilité' : "Modifier l'indisponibilité" }}
          </h4>
          <div class="flex items-center gap-3">
            <span class="text-sm text-gray-600">Type :</span>
            <div class="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-2">
              <span
                :class="
                  localAvailabilities[editingIndex].is_recurring
                    ? 'text-blue-600 font-medium'
                    : 'text-orange-600 font-medium'
                "
                class="text-sm"
              >
                {{ localAvailabilities[editingIndex].is_recurring ? 'Récurrent' : 'Exceptionnel' }}
              </span>
              <button
                v-if="isNewAvailability"
                type="button"
                class="text-xs bg-white text-blue-600 hover:bg-blue-50 px-2 py-1 rounded border border-blue-300 transition-colors"
                @click="toggleRecurring(editingIndex)"
              >
                Changer
              </button>
              <span v-else class="text-xs text-gray-400 italic px-2 py-1"> (non modifiable) </span>
            </div>
          </div>
          <p class="text-xs text-gray-500 italic">
            {{
              localAvailabilities[editingIndex].is_recurring
                ? "Cette indisponibilité s'appliquera à toutes les semaines"
                : "Cette indisponibilité s'appliquera uniquement à la semaine sélectionnée"
            }}
          </p>
        </div>

        <div class="flex flex-col gap-4">
          <FormField
            id="nature"
            v-model="localAvailabilities[editingIndex].nature"
            name="nature"
            label="Nature de la plage"
            :type="FormInputType.SELECT"
            :options="natureOptions"
            :required="true"
          />

          <FormField
            id="day"
            v-model="localAvailabilities[editingIndex].day_id_enum"
            name="day_id_enum"
            label="Jour de la semaine"
            :type="FormInputType.SELECT"
            :options="daysOfWeek"
            :required="true"
          />

          <FormField
            v-if="!localAvailabilities[editingIndex].is_recurring"
            id="week"
            v-model="localAvailabilities[editingIndex].week_id"
            name="week_id"
            label="Semaine"
            :type="FormInputType.SELECT"
            :options="weeks"
            :required="localAvailabilities[editingIndex].is_recurring"
          />

          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <label class="text-sm font-medium text-gray-700">Horaires</label>
              <div class="flex flex-wrap gap-1.5 text-xs">
                <button
                  type="button"
                  class="px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded transition-colors"
                  @click="setPreset('08:00', '12:00')"
                >
                  Matin
                </button>
                <button
                  type="button"
                  class="px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded transition-colors"
                  @click="setPreset('13:30', '17:30')"
                >
                  Après-midi
                </button>
                <button
                  type="button"
                  class="px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded transition-colors"
                  @click="setPreset('08:00', '19:30')"
                >
                  Journée
                </button>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <FormField
                id="startTime"
                v-model="localAvailabilities[editingIndex].available_from"
                name="available_from"
                label="De"
                :type="FormInputType.TIME"
                :required="true"
              />

              <FormField
                id="endTime"
                v-model="localAvailabilities[editingIndex].available_to"
                name="available_to"
                label="À"
                :type="FormInputType.TIME"
                :required="true"
              />
            </div>
          </div>
          <div v-if="hasErrorAvailability" class="text-red-500">
            <p>{{ errorAvailability }}</p>
          </div>
        </div>

        <div class="flex gap-3 justify-end pt-3 border-t border-gray-200">
          <FormButton
            class="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 transition-colors"
            @click="cancelEdit"
          >
            Annuler
          </FormButton>
          <FormButton
            type="submit"
            class="bg-green-500 hover:bg-green-600 text-white px-4 py-2 transition-colors"
          >
            Valider
          </FormButton>
        </div>
      </form>
    </div>
  </div>
</template>
