<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import type {
  AvailabilityDay,
  AvailabilityEditorTexts,
  AvailabilityRuleInput,
} from '@/types/models/availabilities';
import FormField from '@/ui/form/FormField.vue';
import { FormInputType, SelectOption } from '@/types/models/utils';
import FormButton from '@/ui/FormButton.vue';
import IconButton from '@/ui/IconButton.vue';
import { findAvailabilityConflict, validateAvailabilitiesList } from '@unilim-edt/shared';
import { fromLegacyAvailability } from '@/services/adapters';

const props = defineProps<{
  availabilities: AvailabilityRuleInput[];
  weeks: SelectOption[];
  texts: AvailabilityEditorTexts;
  /**
   * Règles d'enseignant : « Indisponible », « Disponible uniquement » ou « Créneau souhaité »,
   * avec le blocage des autres jours. Sans cette option (salles), une règle est une
   * indisponibilité, stricte par défaut.
   */
  withKinds?: boolean;
}>();

const uid = useId();

const emit = defineEmits<{
  'update:availabilities': [availabilities: AvailabilityRuleInput[]];
  edited: [];
}>();

const localAvailabilities = ref<AvailabilityRuleInput[]>([...props.availabilities]);
const editingIndex = ref<number | null>(null);
const isEditing = ref<boolean>(false);
const isNewAvailability = ref<boolean>(false);
const backupAvailability = ref<AvailabilityRuleInput | null>(null);
const blockOtherDays = ref<boolean>(false);
const selectedDays = ref<Array<AvailabilityDay>>(['0']);
const selectedWeeks = ref<number[]>([]);

const availableRecurringWeeks = computed(() => {
  return props.weeks.filter((w) => !selectedWeeks.value.includes(Number(w.value)));
});

const getWeekLabel = (wId: number | string | null | undefined): string => {
  if (wId == null) return '';
  const found = props.weeks.find((w) => String(w.value) === String(wId));
  return found?.label || `Semaine ${wId}`;
};

const getWeekNumber = (wId: number | string | null | undefined): string => {
  if (wId == null) return '';
  const label = getWeekLabel(wId);
  return label.replace(/^Semaine\s*/i, '') || String(wId);
};

const handleRecurringWeekSelect = (event: Event) => {
  const target = event.target as HTMLSelectElement;
  const val = Number(target.value);
  if (val && !selectedWeeks.value.includes(val)) {
    selectedWeeks.value.push(val);
    selectedWeeks.value.sort((a, b) => {
      const labelA = props.weeks.find((w) => Number(w.value) === a)?.label || '';
      const labelB = props.weeks.find((w) => Number(w.value) === b)?.label || '';
      return labelA.localeCompare(labelB, undefined, { numeric: true });
    });
  }
  target.value = '';
};

const removeRecurringWeek = (wId: number) => {
  selectedWeeks.value = selectedWeeks.value.filter((id) => id !== wId);
};

const clearRecurringWeeks = () => {
  selectedWeeks.value = [];
};

const isAllWeeks = (weekIds?: number[]): boolean =>
  !weekIds ||
  weekIds.length === 0 ||
  (props.weeks.length > 0 && weekIds.length >= props.weeks.length);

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
  return validateAvailabilitiesList(
    itemsToCheck.flatMap((item) => {
      if (item.is_recurring && item.week_ids && item.week_ids.length > 0) {
        return item.week_ids.map((wId) => fromLegacyAvailability({ ...item, week_id: wId }));
      }
      return [fromLegacyAvailability(item)];
    }),
  );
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
    localAvailabilities.value.flatMap((item) => {
      if (item.is_recurring && item.week_ids && item.week_ids.length > 0) {
        return item.week_ids.map((wId) => fromLegacyAvailability({ ...item, week_id: wId }));
      }
      return [fromLegacyAvailability(item)];
    }),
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

const dayOptions: { label: string; value: AvailabilityDay }[] = [
  { label: 'Lundi', value: '0' },
  { label: 'Mardi', value: '1' },
  { label: 'Mercredi', value: '2' },
  { label: 'Jeudi', value: '3' },
  { label: 'Vendredi', value: '4' },
  { label: 'Samedi', value: '5' },
];
const daysOfWeek: SelectOption[] = dayOptions;

const natureOptions: SelectOption[] = [
  { label: 'Stricte (bloquante)', value: 'STRICT' },
  { label: 'Souhaitée (flexible)', value: 'FLEXIBLE' },
];

const addAvailability = () => {
  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  selectedDays.value = ['0'];
  selectedWeeks.value = [];
  const newAvailability: AvailabilityRuleInput = {
    day_id_enum: '0',
    available_from: '08:00',
    available_to: '18:00',
    week_id: null, // par défaut récurrente
    is_recurring: true,
    ...(props.withKinds ? { kind: 'UNAVAILABLE' } : { nature: 'STRICT' }),
  };
  localAvailabilities.value.push(newAvailability);
  editingIndex.value = localAvailabilities.value.length - 1;
  isEditing.value = true;
  isNewAvailability.value = true;
  backupAvailability.value = null;
  blockOtherDays.value = false;
  selectedWeeks.value = [];
};

const editAvailability = (index: number) => {
  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  editingIndex.value = index;
  isEditing.value = true;
  isNewAvailability.value = false;
  const item = localAvailabilities.value[index];
  if (!item.nature) {
    item.nature = 'STRICT';
  }
  selectedDays.value = [item.day_id_enum];
  if (item.week_ids && item.week_ids.length > 0) {
    selectedWeeks.value = [...item.week_ids];
  } else if (item.is_recurring) {
    selectedWeeks.value = [];
  } else if (item.week_id != null) {
    selectedWeeks.value = [item.week_id];
  } else {
    selectedWeeks.value = [];
  }
  backupAvailability.value = { ...item };
  blockOtherDays.value = false;
};

const toggleDay = (day: AvailabilityDay) => {
  if (selectedDays.value.includes(day)) {
    if (selectedDays.value.length > 1) {
      selectedDays.value = selectedDays.value.filter((d) => d !== day);
    }
  } else {
    selectedDays.value.push(day);
  }
  if (editingIndex.value !== null && localAvailabilities.value[editingIndex.value]) {
    localAvailabilities.value[editingIndex.value].day_id_enum = selectedDays.value[0];
  }
};

const selectAllWeekdays = () => {
  selectedDays.value = ['0', '1', '2', '3', '4'];
  if (editingIndex.value !== null && localAvailabilities.value[editingIndex.value]) {
    localAvailabilities.value[editingIndex.value].day_id_enum = '0';
  }
};

const selectAllDays = () => {
  selectedDays.value = ['0', '1', '2', '3', '4', '5'];
  if (editingIndex.value !== null && localAvailabilities.value[editingIndex.value]) {
    localAvailabilities.value[editingIndex.value].day_id_enum = '0';
  }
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
  blockOtherDays.value = false;
  selectedWeeks.value = [];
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
  blockOtherDays.value = false;
  selectedWeeks.value = [];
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

  if (editingIndex.value !== index) {
    emitUpdate();
  }
};

const submitAvailability = (isRecurring: boolean) => {
  if (editingIndex.value === null) return;
  const current = localAvailabilities.value[editingIndex.value];
  if (!current) return;

  const startTime = current.available_from;
  const endTime = current.available_to;
  const daysToApply = isNewAvailability.value ? selectedDays.value : [current.day_id_enum];
  const week = current.week_id;

  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  if (toMinutes(startTime) >= toMinutes(endTime) || !startTime || !endTime) {
    hasErrorAvailability.value = true;
    errorAvailability.value = "L'heure de fin doit être supérieure à l'heure de début";
    return;
  }
  if (!daysToApply || daysToApply.length === 0) {
    hasErrorAvailability.value = true;
    errorAvailability.value = 'Veuillez sélectionner au moins un jour';
    return;
  }
  if (!week && !isRecurring) {
    hasErrorAvailability.value = true;
    errorAvailability.value = 'Il y a une erreur dans la semaine renseignée';
    return;
  }

  // Vérification de conflits pour chacun des jours sélectionnés
  const candidateWeekIds = current.is_recurring
    ? selectedWeeks.value.length > 0
      ? [...selectedWeeks.value]
      : undefined
    : undefined;
  const otherIntervals = localAvailabilities.value
    .filter((_, idx) => idx !== editingIndex.value)
    .map((a) => ({ ...fromLegacyAvailability(a), weekIds: a.week_ids }));

  for (const d of daysToApply) {
    const candidateItem = {
      ...fromLegacyAvailability({
        ...current,
        day_id_enum: d,
      }),
      weekIds: candidateWeekIds,
    };
    const conflict = findAvailabilityConflict(candidateItem, otherIntervals);
    if (conflict) {
      hasErrorAvailability.value = true;
      errorAvailability.value = conflict.reason;
      return;
    }
  }

  // Application des semaines récurrentes
  if (current.is_recurring) {
    current.week_ids = selectedWeeks.value.length > 0 ? [...selectedWeeks.value] : undefined;
    current.week_id = null;
  }

  // Application sur les règles
  current.day_id_enum = daysToApply[0];
  if (isNewAvailability.value && daysToApply.length > 1) {
    for (let i = 1; i < daysToApply.length; i++) {
      localAvailabilities.value.push({
        ...current,
        day_id_enum: daysToApply[i],
        week_ids:
          current.is_recurring && selectedWeeks.value.length > 0
            ? [...selectedWeeks.value]
            : undefined,
      });
    }
  }

  // Si on crée une plage "Disponible uniquement" et qu'on a coché le blocage des autres jours
  if (
    props.withKinds &&
    isNewAvailability.value &&
    current.kind === 'AVAILABLE' &&
    blockOtherDays.value
  ) {
    const allDays: Array<AvailabilityDay> = ['0', '1', '2', '3', '4', '5'];
    for (const d of allDays) {
      if (!daysToApply.includes(d)) {
        const alreadyHasRule = localAvailabilities.value.some(
          (a, idx) =>
            idx !== editingIndex.value &&
            a.day_id_enum === d &&
            (current.is_recurring ? a.is_recurring : a.week_id === current.week_id),
        );
        if (!alreadyHasRule) {
          localAvailabilities.value.push({
            day_id_enum: d,
            available_from: '08:00',
            available_to: d === '5' ? '12:00' : '19:30',
            week_id: current.is_recurring ? null : current.week_id,
            is_recurring: current.is_recurring,
            kind: 'UNAVAILABLE',
          });
        }
      }
    }
  }

  saveEdit();
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex justify-between items-center">
      <div>
        <h3 class="text-lg font-semibold">{{ texts.title }}</h3>
        <p v-if="texts.description" class="text-xs text-gray-500">{{ texts.description }}</p>
      </div>
      <FormButton
        class="bg-blue-500 hover:bg-blue-600 text-white text-sm px-3 py-1 transition-colors"
        @click="addAvailability"
      >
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
            <th v-if="withKinds" class="border-b border-gray-300 px-3 py-2 text-left text-xs">
              Règle
            </th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Type</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Nature</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Jour</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Semaine</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Horaire</th>
            <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Motif</th>
            <th class="border-b border-gray-300 px-3 py-2 text-center text-xs">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(availability, index) in localAvailabilities"
            :key="index"
            class="hover:bg-gray-50"
          >
            <td v-if="withKinds" class="border-b border-gray-200 px-3 py-2 text-xs">
              <span
                v-if="availability.kind === 'AVAILABLE'"
                class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800"
              >
                Disponible uniquement
              </span>
              <span
                v-else-if="availability.kind === 'PREFERRED'"
                class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-sky-100 text-sky-800"
              >
                Créneau souhaité
              </span>
              <span
                v-else
                class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-rose-100 text-rose-800"
              >
                Indisponible
              </span>
            </td>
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
              <span v-if="isAllWeeks(availability.week_ids)" class="text-gray-500"> Toutes </span>
              <span
                v-else
                class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200"
              >
                Sem. {{ availability.week_ids!.map(getWeekNumber).join(', ') }}
              </span>
            </td>
            <td v-else class="border-b border-gray-200 px-3 py-2 text-xs">
              Sem. {{ getWeekNumber(availability.week_id) }}
            </td>
            <td
              class="border-b border-gray-200 px-3 py-2 text-xs"
              :class="{ 'font-medium': withKinds }"
            >
              {{ availability.available_from }} - {{ availability.available_to }}
            </td>
            <td class="border-b border-gray-200 px-3 py-2 text-xs text-gray-700">
              {{ availability.reason || '—' }}
            </td>
            <td class="border-b border-gray-200 px-3 py-2 text-center">
              <div class="flex gap-1.5 justify-center items-center">
                <IconButton
                  icon-class="Pencil"
                  bg-color="#E8DEF8"
                  has-shadow
                  padding="w-8 h-8"
                  rounded="rounded-lg"
                  :icon-size="16"
                  title="Modifier"
                  @click="editAvailability(index)"
                />
                <IconButton
                  icon-class="Trash"
                  bg-color="#FDE8E8"
                  icon-color="#DC2626"
                  has-shadow
                  padding="w-8 h-8"
                  rounded="rounded-lg"
                  :icon-size="16"
                  title="Supprimer"
                  @click="removeAvailability(index)"
                />
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="localAvailabilities.length === 0" class="text-gray-500 text-sm italic">
      {{ texts.empty }}
    </div>

    <!-- Modal d'édition / ajout -->
    <div
      v-if="editingIndex !== null"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      @click.self="cancelEdit"
      @keydown.esc.stop="cancelEdit"
    >
      <form
        id="formAvailability"
        class="bg-white rounded-lg shadow-xl p-6 pb-0 w-full max-h-full overflow-y-auto flex flex-col gap-5"
        :class="withKinds ? 'max-w-2xl' : 'max-w-lg'"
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
            {{ isNewAvailability ? texts.newTitle : texts.editTitle }}
          </h4>

          <!-- Sélection de la nature de la règle : Indisponible vs Disponible uniquement vs Créneau souhaité -->
          <div v-if="withKinds" class="flex flex-col gap-1.5">
            <span class="text-sm font-medium text-gray-700">Nature de la règle :</span>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                :class="[
                  'p-3 rounded-lg border text-left transition-all',
                  localAvailabilities[editingIndex].kind !== 'AVAILABLE' &&
                  localAvailabilities[editingIndex].kind !== 'PREFERRED'
                    ? 'border-rose-400 bg-rose-50 text-rose-900 ring-2 ring-rose-400'
                    : 'border-gray-200 hover:bg-gray-50 text-gray-700',
                ]"
                @click="localAvailabilities[editingIndex].kind = 'UNAVAILABLE'"
              >
                <div class="font-medium text-sm flex items-center gap-1.5">
                  <span class="inline-block w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                  Indisponible
                </div>
                <div class="text-xs text-gray-500 mt-1">
                  Ne peut pas enseigner sur ce créneau (libre le reste de la journée).
                </div>
              </button>
              <button
                type="button"
                :class="[
                  'p-3 rounded-lg border text-left transition-all',
                  localAvailabilities[editingIndex].kind === 'AVAILABLE'
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400'
                    : 'border-gray-200 hover:bg-gray-50 text-gray-700',
                ]"
                @click="localAvailabilities[editingIndex].kind = 'AVAILABLE'"
              >
                <div class="font-medium text-sm flex items-center gap-1.5">
                  <span class="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  Disponible uniquement
                </div>
                <div class="text-xs text-gray-500 mt-1">
                  Ne peut enseigner QUE sur ce créneau (reste du jour indisponible).
                </div>
              </button>
              <button
                type="button"
                :class="[
                  'p-3 rounded-lg border text-left transition-all',
                  localAvailabilities[editingIndex].kind === 'PREFERRED'
                    ? 'border-sky-400 bg-sky-50 text-sky-900 ring-2 ring-sky-400'
                    : 'border-gray-200 hover:bg-gray-50 text-gray-700',
                ]"
                @click="
                  localAvailabilities[editingIndex].kind = 'PREFERRED';
                  localAvailabilities[editingIndex].nature = 'FLEXIBLE';
                "
              >
                <div class="font-medium text-sm flex items-center gap-1.5">
                  <span class="inline-block w-2.5 h-2.5 rounded-full bg-sky-500"></span>
                  Créneau souhaité
                </div>
                <div class="text-xs text-gray-500 mt-1">
                  Préfère enseigner sur ce créneau (favorisé sans être imposé).
                </div>
              </button>
            </div>
          </div>

          <!-- Type de récurrence -->
          <div class="flex items-center gap-3 mt-1">
            <span class="text-sm text-gray-600">{{ texts.frequencyLabel }}</span>
            <div class="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-1.5">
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
                class="text-xs bg-white text-blue-600 hover:bg-blue-50 px-2 py-0.5 rounded border border-blue-300 transition-colors"
                @click="toggleRecurring(editingIndex)"
              >
                Changer
              </button>
              <span v-else class="text-xs text-gray-400 italic px-2 py-0.5">
                (non modifiable)
              </span>
            </div>
          </div>
          <p class="text-xs text-gray-500 italic">
            {{
              localAvailabilities[editingIndex].is_recurring
                ? texts.recurringHint
                : texts.exceptionalHint
            }}
          </p>
        </div>

        <div class="flex flex-col gap-4">
          <div
            v-if="withKinds && localAvailabilities[editingIndex].kind === 'PREFERRED'"
            class="rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 text-xs text-sky-900"
          >
            Nature : <strong>Souhaitée (flexible)</strong> — la génération favorise ce créneau sans
            l'imposer.
          </div>
          <FormField
            v-else
            id="nature"
            v-model="localAvailabilities[editingIndex].nature"
            name="nature"
            label="Nature de la plage"
            :type="FormInputType.SELECT"
            :options="natureOptions"
            :required="true"
          />

          <!-- Motif facultatif : dit pourquoi la salle ou l'enseignant est grisé -->
          <FormField
            v-if="!withKinds || localAvailabilities[editingIndex].kind === 'UNAVAILABLE'"
            id="reason"
            v-model="localAvailabilities[editingIndex].reason"
            name="reason"
            label="Motif (facultatif)"
            :type="FormInputType.TEXT"
            placeholder="Ex. travaux, réunion, cours de la licence…"
            maxlength="200"
            :required="false"
          />

          <!-- Sélection des jours de la semaine -->
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-gray-700">
                {{ isNewAvailability ? 'Jours concernés :' : 'Jour de la semaine :' }}
              </span>
              <div v-if="isNewAvailability" class="flex gap-1.5 text-xs">
                <button
                  type="button"
                  class="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded border border-blue-200 transition-colors"
                  @click="selectAllWeekdays"
                >
                  Toute la semaine (Lun-Ven)
                </button>
                <button
                  type="button"
                  class="px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded border border-gray-300 transition-colors"
                  @click="selectAllDays"
                >
                  Tous (+ Sam)
                </button>
              </div>
            </div>

            <!-- Boutons de sélection rapide des jours cliquables -->
            <div v-if="isNewAvailability" class="grid grid-cols-6 gap-1.5 pt-1">
              <button
                v-for="d in dayOptions"
                :key="d.value"
                type="button"
                :class="[
                  'py-2 rounded-lg text-xs font-semibold border transition-all text-center',
                  selectedDays.includes(d.value)
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-300',
                ]"
                @click="toggleDay(d.value)"
              >
                {{ d.label }}
              </button>
            </div>

            <FormField
              v-else
              id="day"
              v-model="localAvailabilities[editingIndex].day_id_enum"
              name="day_id_enum"
              label=""
              :type="FormInputType.SELECT"
              :options="daysOfWeek"
              :required="true"
            />
          </div>

          <!-- Sélection des semaines en mode récurrent -->
          <div v-if="localAvailabilities[editingIndex].is_recurring" class="flex flex-col gap-1.5">
            <label :for="`${uid}-recurring-weeks`" class="text-sm font-medium text-gray-700"
              >Semaines d'application</label
            >
            <div class="relative">
              <select
                :id="`${uid}-recurring-weeks`"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                @change="handleRecurringWeekSelect"
              >
                <option value="" disabled selected>Sélectionner une semaine</option>
                <option
                  v-for="w in availableRecurringWeeks"
                  :key="String(w.value)"
                  :value="w.value"
                >
                  {{ w.label }}
                </option>
              </select>
            </div>

            <!-- Liste des semaines sélectionnées -->
            <div v-if="selectedWeeks.length > 0" class="flex flex-wrap items-center gap-1.5 pt-1">
              <span
                v-for="wId in selectedWeeks"
                :key="wId"
                class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200"
              >
                {{ getWeekLabel(wId) }}
                <button
                  type="button"
                  class="hover:text-blue-900 focus:outline-none ml-0.5 text-blue-600 font-bold"
                  title="Retirer cette semaine"
                  @click="removeRecurringWeek(wId)"
                >
                  ✕
                </button>
              </span>
              <button
                type="button"
                class="text-xs text-gray-500 hover:text-red-600 underline ml-2 transition-colors"
                @click="clearRecurringWeeks"
              >
                Toutes les semaines (réinitialiser)
              </button>
            </div>
            <p v-else class="text-xs text-gray-500 italic">
              Toutes les semaines (par défaut). Vous pouvez sélectionner des semaines spécifiques
              dans la liste ci-dessus.
            </p>
          </div>

          <!-- Sélection de la semaine en mode exceptionnel (inchangé) -->
          <FormField
            v-else
            id="week"
            v-model="localAvailabilities[editingIndex].week_id"
            name="week_id"
            label="Semaine"
            :type="FormInputType.SELECT"
            :options="weeks"
            :required="!localAvailabilities[editingIndex].is_recurring"
          />

          <!-- Aide intervenant : Bloquer les autres jours -->
          <div
            v-if="
              withKinds &&
              isNewAvailability &&
              localAvailabilities[editingIndex].kind === 'AVAILABLE'
            "
            class="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-800 flex items-start gap-2.5"
          >
            <input
              id="blockOtherDays"
              v-model="blockOtherDays"
              type="checkbox"
              class="mt-0.5 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
            />
            <label for="blockOtherDays" class="cursor-pointer select-none">
              <span class="font-semibold"
                >Bloquer automatiquement les autres jours de la semaine</span
              >
              <span class="block text-emerald-700 mt-0.5">
                Génère des indisponibilités toute la journée pour les autres jours sans règle (idéal
                pour les intervenants extérieurs).
              </span>
            </label>
          </div>

          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-gray-700">Horaires</span>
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
                  v-if="withKinds"
                  type="button"
                  class="px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded transition-colors"
                  @click="setPreset('17:30', '19:30')"
                >
                  17h30-19h30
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
          <div v-if="hasErrorAvailability" class="text-red-500" :class="{ 'text-xs': withKinds }">
            <p>{{ errorAvailability }}</p>
          </div>
        </div>

        <!-- Toujours visible : seul le contenu au-dessus défile -->
        <div
          class="sticky bottom-0 flex gap-3 justify-end border-t border-gray-200 bg-white pt-3 pb-6"
        >
          <FormButton
            class="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 transition-colors"
            @click="cancelEdit"
          >
            Annuler
          </FormButton>
          <FormButton type="submit" class="btn-success"> Valider </FormButton>
        </div>
      </form>
    </div>
  </div>
</template>
