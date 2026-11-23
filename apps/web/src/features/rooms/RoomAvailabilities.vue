<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RoomAvailabilityInput } from '@/types/models/rooms';
import FormField from '@/ui/form/FormField.vue';
import { FormInputType, SelectOption } from '@/types/models/utils';
import FormButton from '@/ui/FormButton.vue';
import IconButton from '@/ui/IconButton.vue';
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
const selectedDays = ref<Array<'0' | '1' | '2' | '3' | '4' | '5'>>(['0']);
const selectedWeeks = ref<number[]>([]);
const recurringEditScope = ref<'ALL' | 'EXCEPTION'>('ALL');
const exceptionAction = ref<'CANCEL' | 'REPLACE'>('CANCEL');
const exceptionWeeks = ref<number[]>([]);

const availableRecurringWeeks = computed(() => {
  return props.weeks.filter((w) => !selectedWeeks.value.includes(Number(w.value)));
});

const effectiveRecurringWeekIds = (item?: RoomAvailabilityInput | null): number[] => {
  if (!item) return [];
  if (item.week_ids && item.week_ids.length > 0) {
    return [...item.week_ids];
  }
  return props.weeks.map((w) => Number(w.value));
};

const availableExceptionWeeks = computed(() => {
  const base =
    editingIndex.value !== null
      ? (backupAvailability.value ?? localAvailabilities.value[editingIndex.value])
      : null;
  const activeIds = new Set(effectiveRecurringWeekIds(base));
  return props.weeks.filter(
    (w) => activeIds.has(Number(w.value)) && !exceptionWeeks.value.includes(Number(w.value)),
  );
});

const handleExceptionWeekSelect = (event: Event) => {
  const target = event.target as HTMLSelectElement;
  const val = Number(target.value);
  if (val && !exceptionWeeks.value.includes(val)) {
    exceptionWeeks.value.push(val);
    exceptionWeeks.value.sort((a, b) => {
      const labelA = props.weeks.find((w) => Number(w.value) === a)?.label || '';
      const labelB = props.weeks.find((w) => Number(w.value) === b)?.label || '';
      return labelA.localeCompare(labelB, undefined, { numeric: true });
    });
  }
  target.value = '';
};

const removeExceptionWeek = (wId: number) => {
  exceptionWeeks.value = exceptionWeeks.value.filter((id) => id !== wId);
};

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

const excludedWeeksOf = (weekIds?: number[]): number[] => {
  if (!weekIds || weekIds.length === 0 || props.weeks.length === 0) return [];
  const active = new Set(weekIds);
  return props.weeks.map((w) => Number(w.value)).filter((id) => !active.has(id));
};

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
  selectedDays.value = ['0'];
  selectedWeeks.value = [];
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

const editAvailability = (index: number, scope: 'ALL' | 'EXCEPTION' = 'ALL') => {
  hasErrorAvailability.value = false;
  errorAvailability.value = '';
  editingIndex.value = index;
  isEditing.value = true;
  isNewAvailability.value = false;
  recurringEditScope.value = scope;
  exceptionAction.value = 'CANCEL';
  exceptionWeeks.value = [];
  const item = localAvailabilities.value[index];
  if (!item.nature) {
    item.nature = 'STRICT';
  }
  selectedDays.value = [item.day_id_enum];
  if (item.is_recurring) {
    selectedWeeks.value = isAllWeeks(item.week_ids) ? [] : [...(item.week_ids ?? [])];
  } else if (item.week_ids && item.week_ids.length > 0) {
    selectedWeeks.value = [...item.week_ids];
  } else if (item.week_id != null) {
    selectedWeeks.value = [item.week_id];
  } else {
    selectedWeeks.value = [];
  }
  backupAvailability.value = {
    ...item,
    week_ids: item.week_ids ? [...item.week_ids] : undefined,
  };
};

const toggleDay = (day: '0' | '1' | '2' | '3' | '4' | '5') => {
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
  if (
    !isNewAvailability.value &&
    current.is_recurring &&
    recurringEditScope.value === 'EXCEPTION'
  ) {
    if (exceptionWeeks.value.length === 0) {
      hasErrorAvailability.value = true;
      errorAvailability.value = "Veuillez sélectionner au moins une semaine pour l'exception";
      return;
    }
    if (exceptionAction.value === 'REPLACE') {
      if (toMinutes(startTime) >= toMinutes(endTime) || !startTime || !endTime) {
        hasErrorAvailability.value = true;
        errorAvailability.value = "L'heure de fin doit être supérieure à l'heure de début";
        return;
      }
      const otherIntervals = localAvailabilities.value
        .filter((_, idx) => idx !== editingIndex.value)
        .map((a) => ({ ...fromLegacyAvailability(a), weekIds: a.week_ids }));
      for (const wId of exceptionWeeks.value) {
        const candidateItem = fromLegacyAvailability({
          ...current,
          is_recurring: false,
          week_id: wId,
          week_ids: undefined,
        });
        const conflict = findAvailabilityConflict(candidateItem, otherIntervals);
        if (conflict) {
          hasErrorAvailability.value = true;
          errorAvailability.value = conflict.reason;
          return;
        }
      }
    }

    const baseItem = backupAvailability.value ?? current;
    const remainingWeeks = effectiveRecurringWeekIds(baseItem).filter(
      (wId) => !exceptionWeeks.value.includes(wId),
    );
    const replacementRules: RoomAvailabilityInput[] =
      exceptionAction.value === 'REPLACE'
        ? exceptionWeeks.value.map((wId) => ({
            day_id_enum: current.day_id_enum,
            available_from: startTime,
            available_to: endTime,
            week_id: wId,
            week_ids: undefined,
            is_recurring: false,
            nature: current.nature ?? 'STRICT',
            series_id: null,
          }))
        : [];

    if (remainingWeeks.length === 0) {
      localAvailabilities.value.splice(editingIndex.value, 1, ...replacementRules);
    } else {
      localAvailabilities.value[editingIndex.value] = {
        ...baseItem,
        week_ids: remainingWeeks,
        week_id: null,
        is_recurring: true,
      };
      localAvailabilities.value.push(...replacementRules);
    }
    saveEdit();
    return;
  }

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

  saveEdit();
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex justify-between items-center">
      <h3 class="text-lg font-semibold">Indisponibilités</h3>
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
              <span v-if="isAllWeeks(availability.week_ids)" class="text-gray-500"> Toutes </span>
              <span
                v-else-if="
                  excludedWeeksOf(availability.week_ids).length > 0 &&
                  excludedWeeksOf(availability.week_ids).length <= 5 &&
                  (availability.week_ids?.length ?? 0) >
                    excludedWeeksOf(availability.week_ids).length
                "
                class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200"
              >
                Toutes sauf sem.
                {{ excludedWeeksOf(availability.week_ids).map(getWeekNumber).join(', ') }}
              </span>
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
            <td class="border-b border-gray-200 px-3 py-2 text-xs">
              {{ availability.available_from }} - {{ availability.available_to }}
            </td>
            <td class="border-b border-gray-200 px-3 py-2 text-center">
              <div class="flex gap-1.5 justify-center items-center">
                <button
                  v-if="availability.is_recurring"
                  type="button"
                  class="px-2 py-1 rounded-lg text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors"
                  title="Ajouter une exception sur une ou plusieurs semaines"
                  @click="editAvailability(index, 'EXCEPTION')"
                >
                  Exception
                </button>
                <IconButton
                  icon-class="Pencil"
                  bg-color="#E8DEF8"
                  has-shadow
                  padding="w-8 h-8"
                  rounded="rounded-lg"
                  :icon-size="16"
                  title="Modifier"
                  @click="editAvailability(index, 'ALL')"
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
            {{
              isNewAvailability
                ? 'Ajouter une indisponibilité'
                : localAvailabilities[editingIndex].is_recurring &&
                    recurringEditScope === 'EXCEPTION'
                  ? 'Exception sur une règle récurrente'
                  : "Modifier l'indisponibilité"
            }}
          </h4>

          <!-- Portée de la modification d'une règle récurrente existante -->
          <div
            v-if="!isNewAvailability && localAvailabilities[editingIndex].is_recurring"
            class="flex flex-col gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3"
          >
            <span class="text-xs font-semibold text-slate-700">Portée de la modification :</span>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                :class="[
                  'px-3 py-2 rounded-lg border text-left text-xs font-medium transition-all',
                  recurringEditScope === 'ALL'
                    ? 'bg-blue-50 border-blue-400 text-blue-900 ring-1 ring-blue-400'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50',
                ]"
                @click="recurringEditScope = 'ALL'"
              >
                <div class="font-semibold">Modifier pour toutes les semaines</div>
                <div class="text-[11px] text-gray-500 mt-0.5">
                  Met à jour toute la série récurrente.
                </div>
              </button>
              <button
                type="button"
                :class="[
                  'px-3 py-2 rounded-lg border text-left text-xs font-medium transition-all',
                  recurringEditScope === 'EXCEPTION'
                    ? 'bg-amber-50 border-amber-400 text-amber-900 ring-1 ring-amber-400'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50',
                ]"
                @click="recurringEditScope = 'EXCEPTION'"
              >
                <div class="font-semibold">Exception sur certaines semaines</div>
                <div class="text-[11px] text-gray-500 mt-0.5">
                  Annuler ou remplacer la plage pour une ou plusieurs semaines.
                </div>
              </button>
            </div>

            <!-- Choix des semaines et de l'action d'exception -->
            <div
              v-if="recurringEditScope === 'EXCEPTION'"
              class="flex flex-col gap-3 pt-2 border-t border-slate-200 mt-1"
            >
              <div class="flex flex-col gap-1.5">
                <label class="text-xs font-semibold text-slate-700">
                  Semaine(s) concernée(s) par l'exception :
                </label>
                <select
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                  @change="handleExceptionWeekSelect"
                >
                  <option value="" disabled selected>
                    Sélectionner une semaine où s'applique cette règle
                  </option>
                  <option
                    v-for="w in availableExceptionWeeks"
                    :key="String(w.value)"
                    :value="w.value"
                  >
                    {{ w.label }}
                  </option>
                </select>
                <div
                  v-if="exceptionWeeks.length > 0"
                  class="flex flex-wrap items-center gap-1.5 pt-1"
                >
                  <span
                    v-for="wId in exceptionWeeks"
                    :key="wId"
                    class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-900 border border-amber-300"
                  >
                    {{ getWeekLabel(wId) }}
                    <button
                      type="button"
                      class="hover:text-amber-950 focus:outline-none ml-0.5 text-amber-700 font-bold"
                      title="Retirer cette semaine"
                      @click="removeExceptionWeek(wId)"
                    >
                      ✕
                    </button>
                  </span>
                </div>
              </div>

              <div class="flex flex-col gap-1.5">
                <span class="text-xs font-semibold text-slate-700">Action sur ces semaines :</span>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    :class="[
                      'px-3 py-2 rounded-lg border text-left text-xs transition-all',
                      exceptionAction === 'CANCEL'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 ring-1 ring-emerald-400 font-semibold'
                        : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50',
                    ]"
                    @click="exceptionAction = 'CANCEL'"
                  >
                    <div>Annuler la règle sur ces semaines</div>
                    <div class="text-[11px] font-normal text-gray-500 mt-0.5">
                      Le créneau redevient libre pour la ou les semaines choisies.
                    </div>
                  </button>
                  <button
                    type="button"
                    :class="[
                      'px-3 py-2 rounded-lg border text-left text-xs transition-all',
                      exceptionAction === 'REPLACE'
                        ? 'bg-amber-50 border-amber-400 text-amber-900 ring-1 ring-amber-400 font-semibold'
                        : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50',
                    ]"
                    @click="exceptionAction = 'REPLACE'"
                  >
                    <div>Remplacer par une autre plage</div>
                    <div class="text-[11px] font-normal text-gray-500 mt-0.5">
                      Applique les nouveaux horaires ci-dessous sur ces semaines.
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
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

        <div
          v-if="
            isNewAvailability ||
            !localAvailabilities[editingIndex].is_recurring ||
            recurringEditScope === 'ALL' ||
            exceptionAction === 'REPLACE'
          "
          class="flex flex-col gap-4"
        >
          <FormField
            id="nature"
            v-model="localAvailabilities[editingIndex].nature"
            name="nature"
            label="Nature de la plage"
            :type="FormInputType.SELECT"
            :options="natureOptions"
            :required="true"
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
                v-for="d in daysOfWeek"
                :key="String(d.value)"
                type="button"
                :class="[
                  'py-2 rounded-lg text-xs font-semibold border transition-all text-center',
                  selectedDays.includes(d.value as any)
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-300',
                ]"
                @click="toggleDay(d.value as any)"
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
          <div
            v-if="
              localAvailabilities[editingIndex].is_recurring && recurringEditScope !== 'EXCEPTION'
            "
            class="flex flex-col gap-1.5"
          >
            <label class="text-sm font-medium text-gray-700">Semaines d'application</label>
            <div class="relative">
              <select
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
            v-else-if="!localAvailabilities[editingIndex].is_recurring"
            id="week"
            v-model="localAvailabilities[editingIndex].week_id"
            name="week_id"
            label="Semaine"
            :type="FormInputType.SELECT"
            :options="weeks"
            :required="!localAvailabilities[editingIndex].is_recurring"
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
        </div>
        <div v-if="hasErrorAvailability" class="text-red-500 text-xs">
          <p>{{ errorAvailability }}</p>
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
