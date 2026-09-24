<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import Popup from "@/Components/Popup/Popup.vue";
import CloseWithoutSaveConfirmationPopup from "@/Components/CloseWithoutSaveConfirmationPopup.vue";
import { useCalendarStore } from '@/stores/calendar';
import { api } from "@/api/client";
import { useRoomService } from "@/services/roomService";
import { useTeacherService } from "@/services/teacherService";
import { useTeachingService } from "@/services/teachingService";
import { Teaching } from "@/types/models/teachings";

const calendarStore = useCalendarStore();
const showPopup = computed(() => calendarStore.showingAddSlotPopup);
const popupData = computed(() => calendarStore.addSlotPopupData);

const emit = defineEmits<{
    (event: 'slot-created'): void;
}>();

// Form state
const selectedTeachingId = ref<number | ''>('');
const selectedRoomIds = ref<number[]>([]);
const selectedTeacherIds = ref<number[]>([]);
const duration = ref<number>(60);
const isEvaluation = ref(false);
const selectedType = ref<string>('CM');
const showConfirmation = ref(false);

// Data loading
const teachings = ref<Teaching[]>([]);
const teachingsLoading = ref(false);
const teachingsError = ref<string | null>(null);

const roomOptions = ref<Array<{ id: number; name: string }>>([]);
const roomsLoading = ref(false);
const roomsError = ref<string | null>(null);
const roomIdToAdd = ref<number | ''>('');

const teacherOptions = ref<Array<{ id: number; name: string }>>([]);
const teachersLoading = ref(false);
const teachersError = ref<string | null>(null);
const teacherIdToAdd = ref<number | ''>('');

const slotTypes = ['CM', 'TD', 'TP', 'SAE'];

const initialState = {
    selectedTeachingId: '' as number | '',
    selectedRoomIds: [] as number[],
    selectedTeacherIds: [] as number[],
    duration: 60,
    isEvaluation: false,
    selectedType: 'CM',
};

const hasChanges = computed(() => {
    return (
        selectedTeachingId.value !== initialState.selectedTeachingId ||
        selectedRoomIds.value.length !== initialState.selectedRoomIds.length ||
        selectedTeacherIds.value.length !== initialState.selectedTeacherIds.length ||
        duration.value !== initialState.duration ||
        isEvaluation.value !== initialState.isEvaluation ||
        selectedType.value !== initialState.selectedType
    );
});

const resetForm = () => {
    selectedTeachingId.value = '';
    selectedRoomIds.value = [];
    selectedTeacherIds.value = [];
    duration.value = 60;
    isEvaluation.value = false;
    selectedType.value = 'CM';
    roomIdToAdd.value = '';
    teacherIdToAdd.value = '';
};

const fetchTeachings = async () => {
    if (!popupData.value?.yearId) return;

    try {
        teachingsLoading.value = true;
        teachingsError.value = null;
        const data = await useTeachingService().getTeachings(popupData.value.yearId);
        teachings.value = Array.isArray(data) ? data : [];
    } catch (error) {
        console.error('Erreur lors du chargement des ressources:', error);
        teachingsError.value = "Impossible de charger la liste des ressources.";
    } finally {
        teachingsLoading.value = false;
    }
};

const fetchRoomOptions = async () => {
    if (roomOptions.value.length > 0) return;

    try {
        roomsLoading.value = true;
        roomsError.value = null;
        roomOptions.value = await useRoomService().getRooms();
    } catch (error) {
        console.error('Erreur lors du chargement des salles:', error);
        roomsError.value = "Impossible de charger la liste des salles.";
    } finally {
        roomsLoading.value = false;
    }
};

const fetchTeacherOptions = async () => {
    if (!popupData.value?.yearId) return;

    try {
        teachersLoading.value = true;
        teachersError.value = null;
        const data = await useTeacherService().getTeachers(popupData.value.yearId);
        teacherOptions.value = Array.isArray(data)
            ? data.map((teacher: any) => ({
                id: teacher.id,
                name: `${teacher.firstname ?? teacher.first_name ?? ''} ${teacher.lastname ?? teacher.last_name ?? ''}`.trim() || teacher.name || teacher.code || `Prof ${teacher.id}`,
            }))
            : [];
    } catch (error) {
        console.error('Erreur lors du chargement des enseignants:', error);
        teachersError.value = "Impossible de charger la liste des enseignants.";
    } finally {
        teachersLoading.value = false;
    }
};

const selectedRoomsDetails = computed(() => {
    return selectedRoomIds.value.map((id) => {
        const option = roomOptions.value.find((room) => room.id === id);
        return option ? option : { id, name: `Salle ${id}` };
    });
});

const availableRoomOptions = computed(() => {
    return roomOptions.value.filter(
        (room) => !selectedRoomIds.value.includes(room.id),
    );
});

const handleAddRoom = () => {
    if (roomIdToAdd.value === '' || roomIdToAdd.value === null) {
        return;
    }
    const roomId = Number(roomIdToAdd.value);
    if (!Number.isNaN(roomId) && !selectedRoomIds.value.includes(roomId)) {
        selectedRoomIds.value = [...selectedRoomIds.value, roomId];
    }
    roomIdToAdd.value = '';
};

const removeRoom = (roomId: number) => {
    selectedRoomIds.value = selectedRoomIds.value.filter((id) => id !== roomId);
};

const selectedTeachersDetails = computed(() => {
    return selectedTeacherIds.value.map((id) => {
        const option = teacherOptions.value.find((teacher) => teacher.id === id);
        return option ? option : { id, name: `Prof ${id}` };
    });
});

const availableTeacherOptions = computed(() => {
    return teacherOptions.value.filter(
        (teacher) => !selectedTeacherIds.value.includes(teacher.id),
    );
});

const handleAddTeacher = () => {
    if (teacherIdToAdd.value === '' || teacherIdToAdd.value === null) {
        return;
    }
    const teacherId = Number(teacherIdToAdd.value);
    if (!Number.isNaN(teacherId) && !selectedTeacherIds.value.includes(teacherId)) {
        selectedTeacherIds.value = [...selectedTeacherIds.value, teacherId];
    }
    teacherIdToAdd.value = '';
};

const removeTeacher = (teacherId: number) => {
    selectedTeacherIds.value = selectedTeacherIds.value.filter((id) => id !== teacherId);
};

watch(showPopup, (visible) => {
    if (visible) {
        resetForm();
        fetchTeachings();
        fetchRoomOptions();
        fetchTeacherOptions();
    }
}, { immediate: true });

const closePopup = () => {
    if (hasChanges.value) {
        showConfirmation.value = true;
    } else {
        calendarStore.hideAddSlotPopup();
    }
};

const confirmClose = () => {
    showConfirmation.value = false;
    calendarStore.hideAddSlotPopup();
};

const cancelClose = () => {
    showConfirmation.value = false;
};

const canSubmit = computed(() => {
    return selectedTeachingId.value !== '' && duration.value > 0;
});

const createSlot = async () => {
    if (!popupData.value || !canSubmit.value) return;

    try {
        const payload = {
            promotionId: popupData.value.promotionId,
            groupId: popupData.value.groupId ?? null,
            subgroupId: popupData.value.subgroupId ?? null,
            teachingId: selectedTeachingId.value,
            duration: duration.value / 60, // Convert minutes to hours
            type: selectedType.value,
            isEvaluation: isEvaluation.value,
            isNeutralized: false,
            isReplaced: false,
            roomIds: selectedRoomIds.value,
            teacherIds: selectedTeacherIds.value,
            // No startTime and dayIndex means it goes to waiting zone
            startTime: null,
            dayIndex: null,
        };

        await api.post(`/weeks/${popupData.value.weekId}/timetable-entries`, payload);

        calendarStore.hideAddSlotPopup();
        emit('slot-created');
    } catch (error: any) {
        console.error('Erreur lors de la création du créneau:', error);
        const message = error?.response?.data?.message ?? error?.response?.data?.error ?? 'Erreur inconnue';
        alert(`Erreur: ${message}`);
    }
};

const selectedTeachingName = computed(() => {
    if (selectedTeachingId.value === '') return null;
    const teaching = teachings.value.find(t => t.id === selectedTeachingId.value);
    return teaching?.name ?? null;
});
</script>

<template>
    <Popup
        title="Ajouter un nouveau cours"
        :show="showPopup"
        @close="closePopup"
    >
        <template #content>
            <div v-if="popupData" class="space-y-4">
                <!-- Sélecteur de ressource -->
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Ressource</label>
                    <select
                        v-model="selectedTeachingId"
                        class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                        :disabled="teachingsLoading"
                    >
                        <option value="" disabled>
                            {{ teachingsLoading ? 'Chargement...' : 'Sélectionner une ressource' }}
                        </option>
                        <option v-for="teaching in teachings" :key="teaching.id" :value="teaching.id">
                            {{ teaching.name }}
                        </option>
                    </select>
                    <p v-if="teachingsError" class="text-xs text-rose-600 mt-1">{{ teachingsError }}</p>
                </div>

                <!-- Type de cours -->
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Type de cours</label>
                    <select
                        v-model="selectedType"
                        class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                    >
                        <option v-for="type in slotTypes" :key="type" :value="type">
                            {{ type }}
                        </option>
                    </select>
                </div>

                <!-- Professeurs -->
                <div class="space-y-3">
                    <div class="flex items-center justify-between gap-2">
                        <label class="block text-sm font-medium text-gray-700">Professeurs</label>
                        <span class="text-xs text-gray-500">{{ selectedTeacherIds.length }} sélectionné(s)</span>
                    </div>

                    <div class="flex flex-wrap gap-2">
                        <div
                            v-for="teacher in selectedTeachersDetails"
                            :key="teacher.id"
                            class="flex items-center gap-2 bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full text-sm"
                        >
                            <span>{{ teacher.name }}</span>
                            <button
                                type="button"
                                class="text-emerald-600 hover:text-emerald-800"
                                @click="removeTeacher(teacher.id)"
                            >
                                ✕
                            </button>
                        </div>
                        <span v-if="!selectedTeacherIds.length" class="text-sm text-gray-500">Aucun professeur sélectionné.</span>
                    </div>

                    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <select
                            v-model="teacherIdToAdd"
                            class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                            :disabled="teachersLoading"
                        >
                            <option value="" disabled>
                                {{ teachersLoading ? 'Chargement...' : 'Sélectionner un professeur' }}
                            </option>
                            <option v-for="teacher in availableTeacherOptions" :key="teacher.id" :value="teacher.id">
                                {{ teacher.name }}
                            </option>
                        </select>
                        <button
                            type="button"
                            class="px-4 py-2 rounded-md bg-emerald-500 text-white text-sm disabled:opacity-50"
                            :disabled="teacherIdToAdd === ''"
                            @click="handleAddTeacher"
                        >
                            Ajouter
                        </button>
                    </div>
                    <p v-if="teachersError" class="text-xs text-rose-600">{{ teachersError }}</p>
                </div>

                <!-- Salles -->
                <div class="space-y-3">
                    <div class="flex items-center justify-between gap-2">
                        <label class="block text-sm font-medium text-gray-700">Salles</label>
                        <span class="text-xs text-gray-500">{{ selectedRoomIds.length }} assignée(s)</span>
                    </div>

                    <div class="flex flex-wrap gap-2">
                        <div
                            v-for="room in selectedRoomsDetails"
                            :key="room.id"
                            class="flex items-center gap-2 bg-blue-50 text-blue-800 px-3 py-1 rounded-full text-sm"
                        >
                            <span>{{ room.name }}</span>
                            <button
                                type="button"
                                class="text-blue-600 hover:text-blue-800"
                                @click="removeRoom(room.id)"
                            >
                                ✕
                            </button>
                        </div>
                        <span v-if="!selectedRoomIds.length" class="text-sm text-gray-500">Aucune salle sélectionnée.</span>
                    </div>

                    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <select
                            v-model="roomIdToAdd"
                            class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                            :disabled="roomsLoading"
                        >
                            <option value="" disabled>
                                {{ roomsLoading ? 'Chargement...' : 'Sélectionner une salle' }}
                            </option>
                            <option v-for="room in availableRoomOptions" :key="room.id" :value="room.id">
                                {{ room.name }}
                            </option>
                        </select>
                        <button
                            type="button"
                            class="px-4 py-2 rounded-md bg-blue-500 text-white text-sm disabled:opacity-50"
                            :disabled="roomIdToAdd === ''"
                            @click="handleAddRoom"
                        >
                            Ajouter
                        </button>
                    </div>
                    <p v-if="roomsError" class="text-xs text-rose-600">{{ roomsError }}</p>
                </div>

                <!-- Durée en minutes -->
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">Durée (en minutes)</label>
                    <input
                        type="number"
                        v-model.number="duration"
                        min="15"
                        step="15"
                        placeholder="ex : 60"
                        class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                    />
                </div>

                <!-- Évaluation -->
                <div class="flex items-center gap-2">
                    <input
                        type="checkbox"
                        id="isEvaluationAdd"
                        v-model="isEvaluation"
                        class="rounded border-gray-300 text-emerald-600 shadow-sm focus:border-emerald-300 focus:ring focus:ring-emerald-200 focus:ring-opacity-50"
                    />
                    <label for="isEvaluationAdd" class="text-sm font-medium text-gray-700 select-none">Est une évaluation</label>
                </div>

                <!-- Info zone d'attente -->
                <div class="p-3 bg-amber-50 rounded-md border border-amber-200">
                    <p class="text-sm text-amber-800">
                        <span class="font-medium">ℹ️ Info :</span> Le cours sera ajouté en zone d'attente. Vous pourrez ensuite le glisser-déposer sur l'emploi du temps.
                    </p>
                </div>
            </div>
        </template>

        <template #footer>
            <button
                @click="createSlot"
                :disabled="!canSubmit"
                :class="[
                    'w-full py-3 px-4 rounded-lg transition-colors',
                    canSubmit
                        ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                ]"
            >
                Ajouter en zone d'attente
            </button>
        </template>
    </Popup>

    <CloseWithoutSaveConfirmationPopup
        :show="showConfirmation"
        @close="confirmClose"
        @cancel="cancelClose"
    />
</template>
