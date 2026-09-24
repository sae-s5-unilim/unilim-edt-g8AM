<script setup lang="ts">
import { ref, watch } from "vue";
import { RoomAvailabilityInput } from "@/types/models/rooms";
import FormField from "@/Components/Form/FormField.vue";
import { FormInputType, SelectOption } from "@/types/models/utils";
import FormButton from "@/Components/FormButton.vue";

const props = defineProps<{
    availabilities: RoomAvailabilityInput[];
    weeks: SelectOption[];
}>();

const emit = defineEmits(["update:availabilities", "edited"]);

const localAvailabilities = ref<RoomAvailabilityInput[]>([...props.availabilities]);
const editingIndex = ref<number | null>(null);
const isEditing = ref<boolean>(false);
const isNewAvailability = ref<boolean>(false);
const backupAvailability = ref<RoomAvailabilityInput | null>(null);

watch(() => props.availabilities, (newAvailabilities) => {
    if (!isEditing.value) {
        localAvailabilities.value = [...newAvailabilities];
        editingIndex.value = null;
    }
}, { deep: true });

const daysOfWeek: SelectOption[] = [
    { label: "Lundi", value: '0' },
    { label: "Mardi", value: '1' },
    { label: "Mercredi", value: '2' },
    { label: "Jeudi", value: '3' },
    { label: "Vendredi", value: '4' },
    { label: "Samedi", value: '5' },
];

const addAvailability = () => {
    const newAvailability: RoomAvailabilityInput = {
        day_id_enum: '0',
        available_from: "08:00",
        available_to: "18:00",
        week_id: null, // par défaut récurrente
        is_recurring: true,
    };
    localAvailabilities.value.push(newAvailability);
    editingIndex.value = localAvailabilities.value.length - 1;
    isEditing.value = true;
    isNewAvailability.value = true;
    backupAvailability.value = null;
};

const editAvailability = (index: number) => {
    editingIndex.value = index;
    isEditing.value = true;
    isNewAvailability.value = false;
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
    editingIndex.value = null;
    isEditing.value = false;
    isNewAvailability.value = false;
    backupAvailability.value = null;
};

const saveEdit = () => {
    emitUpdate();
    editingIndex.value = null;
    isEditing.value = false;
    isNewAvailability.value = false;
    backupAvailability.value = null;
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

const emitUpdate = () => {
    emit("update:availabilities", localAvailabilities.value);
    emit("edited");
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
</script>

<template>
    <div class="flex flex-col gap-4">
        <div class="flex justify-between items-center">
            <h3 class="text-lg font-semibold">Indisponibilités</h3>
            <FormButton
                class="bg-blue-500 text-white text-sm px-3 py-1"
                @click="addAvailability"
            >
                + Ajouter
            </FormButton>
        </div>

        <div v-if="localAvailabilities.length > 0" class="overflow-x-auto max-h-64 overflow-y-auto border border-gray-300 rounded-lg">
            <table class="min-w-full border-collapse text-sm">
                <thead class="bg-gray-100 sticky top-0">
                <tr>
                    <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Type</th>
                    <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Jour</th>
                    <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Semaine</th>
                    <th class="border-b border-gray-300 px-3 py-2 text-left text-xs">Horaire</th>
                    <th class="border-b border-gray-300 px-3 py-2 text-center text-xs">Actions</th>
                </tr>
                </thead>
                <tbody>
                <tr v-for="(availability, index) in localAvailabilities" :key="index" class="hover:bg-gray-50">
                    <td class="border-b border-gray-200 px-3 py-2">
                            <span
                                :class="availability.is_recurring ? 'text-blue-600 font-medium text-xs' : 'text-orange-600 font-medium text-xs'"
                            >
                                {{ availability.is_recurring ? "Récurrent" : "Exceptionnel" }}
                            </span>
                    </td>
                    <td class="border-b border-gray-200 px-3 py-2 text-xs">
                        {{ daysOfWeek.find(d => d.value === availability.day_id_enum)?.label || availability.day_id_enum }}
                    </td>
                    <td class="border-b border-gray-200 px-3 py-2 text-xs">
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
            <div class="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg flex flex-col gap-5"
                 @click.stop
            >
                <div class="flex flex-col gap-3 pb-3 border-b border-gray-200">
                    <h4 class="text-lg font-semibold text-gray-800">
                        {{ isNewAvailability ? "Ajouter une indisponibilité" : "Modifier l'indisponibilité" }}
                    </h4>
                    <div class="flex items-center gap-3">
                        <span class="text-sm text-gray-600">Type :</span>
                        <div class="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-2">
                        <span
                            :class="localAvailabilities[editingIndex].is_recurring ? 'text-blue-600 font-medium' : 'text-orange-600 font-medium'"
                            class="text-sm"
                        >
                            {{ localAvailabilities[editingIndex].is_recurring ? "Récurrent" : "Exceptionnel" }}
                        </span>
                            <button
                                v-if="isNewAvailability"
                                type="button"
                                @click="toggleRecurring(editingIndex)"
                                class="text-xs bg-white text-blue-600 hover:bg-blue-50 px-2 py-1 rounded border border-blue-300 transition-colors"
                            >
                                Changer
                            </button>
                            <span v-else class="text-xs text-gray-400 italic px-2 py-1">
                            (non modifiable)
                        </span>
                        </div>
                    </div>
                    <p class="text-xs text-gray-500 italic">
                        {{ localAvailabilities[editingIndex].is_recurring
                        ? "Cette indisponibilité s'appliquera à toutes les semaines"
                        : "Cette indisponibilité s'appliquera uniquement à la semaine sélectionnée" }}
                    </p>
                </div>

                <div class="flex flex-col gap-4">
                    <FormField
                        label="Jour de la semaine"
                        :type="FormInputType.SELECT"
                        :options="daysOfWeek"
                        v-model="localAvailabilities[editingIndex].day_id_enum"
                    />

                    <FormField
                        v-if="!localAvailabilities[editingIndex].is_recurring"
                        label="Semaine"
                        :type="FormInputType.SELECT"
                        :options="weeks"
                        v-model="localAvailabilities[editingIndex].week_id"
                    />

                    <div class="flex flex-col gap-2">
                        <label class="text-sm font-medium text-gray-700">Horaires</label>
                        <div class="grid grid-cols-2 gap-3">
                            <FormField
                                label="De"
                                :type="FormInputType.TIME"
                                v-model="localAvailabilities[editingIndex].available_from"
                            />

                            <FormField
                                label="À"
                                :type="FormInputType.TIME"
                                v-model="localAvailabilities[editingIndex].available_to"
                            />
                        </div>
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
                        class="bg-green-500 hover:bg-green-600 text-white px-4 py-2 transition-colors"
                        @click="saveEdit"
                    >
                        Valider
                    </FormButton>
                </div>
            </div>
        </div>
    </div>
</template>
