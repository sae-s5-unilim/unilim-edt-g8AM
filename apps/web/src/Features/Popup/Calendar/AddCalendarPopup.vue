<script setup lang="ts">
import { ref, computed, watch } from "vue";
import Popup from "@/Components/Popup/Popup.vue";
import CloseWithoutSaveConfirmationPopup from "@/Components/CloseWithoutSaveConfirmationPopup.vue";
import { useCalendarStore } from '@/stores/calendar';
import { api } from "@/api/client";
import { useRoomService } from "@/services/roomService";
import { useTeacherService } from "@/services/teacherService";
import { useTeachingService } from "@/services/teachingService";
import { Teaching } from "@/types/models/teachings";
import { SlotType } from "@/types/models/calendars";

const calendarStore = useCalendarStore();
const showPopup = computed(() => calendarStore.showingAddCalendarPopup);
const popupData = computed(() => calendarStore.addCalendarPopupData);
const emit = defineEmits<{
    (event: 'slot-created'): void;
}>();

const props = defineProps<{
    teaching: Teaching;
}>();

const initialState = {
    replacementProfessor: "",
    hours: "",
    evaluation: false,
    replaced: false,
    neutralized: false,
};

const replacementProfessor = ref(initialState.replacementProfessor);
const slotDuration = ref(initialState.hours);
const evaluation = ref(initialState.evaluation);
const replaced = ref(initialState.replaced);
const neutralized = ref(initialState.neutralized);
const showConfirmation = ref(false);
const teacherOptions = ref<Array<{ id: number; name: string }>>([]);
const teachersLoading = ref(false);
const teachersError = ref<string | null>(null);
const teachersLoaded = ref(false);
const loadedYearId = ref<number | null>(null);
const teachingYearId = ref<number | null>(props.teaching?.year_id ?? props.teaching?.year?.id ?? null);
const selectedTeacherIds = ref<number[]>([]);
const initialTeacherIds = ref<number[]>([]);
const teacherIdToAdd = ref<number | ''>('');

const MAX_TEACHERS = 2;

const resolveTeachingYearId = async (): Promise<number | null> => {
    if (teachingYearId.value) {
        return teachingYearId.value;
    }

    if (!props.teaching?.id) {
        return null;
    }

    try {
        // Prévisionnel d'un enseignement : axe « Calendrier et EDT » (501 pour l'instant).
        const { data } = await api.get(`/teachings/${props.teaching.id}/planning`);
        const resolvedYearId = data?.year?.id ?? data?.year_id ?? null;
        if (resolvedYearId) {
            teachingYearId.value = resolvedYearId;
            return resolvedYearId;
        }
    } catch (error) {
        console.error('Erreur lors de la récupération de l\'année de l\'enseignement:', error);
        teachersError.value = "Impossible de déterminer l'année associée à cet enseignement.";
    }

    return null;
};

const fetchTeacherOptions = async () => {
    if (teachersLoading.value) {
        return;
    }

    const yearId = await resolveTeachingYearId();
    if (!yearId) {
        return;
    }

    if (teachersLoaded.value && loadedYearId.value === yearId) {
        return;
    }

    try {
        teachersLoading.value = true;
        teachersError.value = null;
        const data = await useTeacherService().getTeachers(yearId);
        teacherOptions.value = Array.isArray(data)
            ? data.map((teacher: any) => ({
                id: teacher.id,
                name: `${teacher.firstname ?? ''} ${teacher.lastname ?? ''}`.trim() || teacher.name || `Prof ${teacher.id}`,
            }))
            : [];
        teachersLoaded.value = true;
        loadedYearId.value = yearId;
    } catch (error) {
        console.error('Erreur lors du chargement des enseignants:', error);
        teachersError.value = "Impossible de charger la liste des enseignants.";
    } finally {
        teachersLoading.value = false;
    }
};

watch(
    () => props.teaching?.id,
    () => {
        teachingYearId.value = props.teaching?.year_id ?? props.teaching?.year?.id ?? null;
        teachersLoaded.value = false;
        loadedYearId.value = null;
        teacherOptions.value = [];
        if (showPopup.value) {
            fetchTeacherOptions();
        }
    },
);

const syncTeacherSelection = (ids: number[]) => {
    selectedTeacherIds.value = [...ids];
    initialTeacherIds.value = [...ids];
};

// Mettre à jour les données quand un enseignant est déposé
watch(
    popupData,
    (newData) => {
        const ids = newData?.teacherIds ?? [];
        syncTeacherSelection(ids);
    },
    { immediate: true },
);

watch(selectedTeacherIds, (ids) => {
    if (calendarStore.addCalendarPopupData) {
        calendarStore.addCalendarPopupData.teacherIds = [...ids];
    }
}, { deep: true });

watch(showPopup, (visible) => {
    if (visible) {
        fetchTeacherOptions();
    } else {
        teacherIdToAdd.value = '';
    }
}, { immediate: true });

const selectedTeachersDetails = computed(() => {
    return selectedTeacherIds.value.map((id) => {
        const option = teacherOptions.value.find((teacher) => teacher.id === id);
        if (option) {
            return option;
        }
        const fallbackName = JSON.parse(localStorage.getItem('lastTeacherDrag') || '{}');
        if (fallbackName?.id === id) {
            return { id, name: fallbackName.name ?? `Prof ${id}` };
        }
        return { id, name: `Prof ${id}` };
    });
});

const availableTeacherOptions = computed(() => {
    return teacherOptions.value.filter(
        (teacher) => !selectedTeacherIds.value.includes(teacher.id),
    );
});

const canAddMoreTeachers = computed(() => selectedTeacherIds.value.length < MAX_TEACHERS);

const handleAddTeacher = () => {
    if (!canAddMoreTeachers.value || teacherIdToAdd.value === '' || teacherIdToAdd.value === null) {
        return;
    }
    const teacherId = Number(teacherIdToAdd.value);
    if (!selectedTeacherIds.value.includes(teacherId)) {
        selectedTeacherIds.value = [...selectedTeacherIds.value, teacherId];
    }
    teacherIdToAdd.value = '';
};

const removeTeacher = (teacherId: number) => {
    selectedTeacherIds.value = selectedTeacherIds.value.filter((id) => id !== teacherId);
};

const teachersMaxReached = computed(() => selectedTeacherIds.value.length >= MAX_TEACHERS);

const hasChanges = computed(() => {
    return (
        replacementProfessor.value !== initialState.replacementProfessor ||
        slotDuration.value !== initialState.hours ||
        evaluation.value !== initialState.evaluation ||
        replaced.value !== initialState.replaced ||
        neutralized.value !== initialState.neutralized ||
        selectedTeacherIds.value.length !== initialTeacherIds.value.length ||
        selectedTeacherIds.value.some((id, index) => id !== initialTeacherIds.value[index])
    );
});

const confirmClose = () => {
    showConfirmation.value = false;
    calendarStore.hideAddCalendarPopup();
};

const cancelClose = () => {
    showConfirmation.value = false;
};

const closePopup = () => {
    if (hasChanges.value) {
        showConfirmation.value = true;
    } else {
        calendarStore.hideAddCalendarPopup();
    }
};

const modifyCalendar = async () => {
    if (!popupData.value) return;

    try {
        const parsedDuration = parseFloat(slotDuration.value);

        if (Number.isNaN(parsedDuration) || parsedDuration <= 0) {
            console.error('Durée invalide pour le créneau.');
            return;
        }

        if (!selectedTeacherIds.value.length) {
            console.error('Aucun enseignant sélectionné pour le créneau.');
            return;
        }

        const content = {
            duration: parsedDuration,
            teacher_ids: selectedTeacherIds.value,
            teaching_id: props.teaching.id,
            substitute_teacher_id: null, // TODO
            promotion_id: popupData.value.groupData.promotionId,
            group_id: popupData.value.type == SlotType.TD ? popupData.value.groupData.id : null,
            subgroup_id: popupData.value.type == SlotType.TP ? popupData.value.groupData.id : null,
            is_evaluation: evaluation.value,
            is_replaced: replaced.value,
            is_neutralized: neutralized.value,
            week_id: popupData.value.weekData.id,
            type: popupData.value.type
        };

        await api.post(`/slots`, content);

        calendarStore.hideAddCalendarPopup();
        emit('slot-created');
    } catch (error) {
        console.error('Erreur lors de la sauvegarde:', error);
    }
};

</script>

<template>
    <Popup
        title="Ajout d'un horaire"
        :show="showPopup"
        @close="closePopup"
    >
        <template v-slot:content>
            <div class="space-y-4">
                <!-- Professeurs -->
                <div class="space-y-3">
                    <div class="flex items-center justify-between gap-2">
                        <label class="block text-sm font-medium text-gray-700">Professeurs (max {{ MAX_TEACHERS }})</label>
                        <span class="text-xs text-gray-500">{{ selectedTeacherIds.length }}/{{ MAX_TEACHERS }}</span>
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
                            :disabled="teachersLoading || teachersMaxReached"
                        >
                            <option value="" disabled>
                                {{ teachersLoading ? 'Chargement...' : teachersMaxReached ? 'Limite atteinte' : 'Sélectionner un professeur' }}
                            </option>
                            <option v-for="teacher in availableTeacherOptions" :key="teacher.id" :value="teacher.id">
                                {{ teacher.name }}
                            </option>
                        </select>
                        <button
                            type="button"
                            class="px-4 py-2 rounded-md bg-emerald-500 text-white text-sm disabled:opacity-50"
                            :disabled="teacherIdToAdd === '' || teachersMaxReached"
                            @click="handleAddTeacher"
                        >
                            Ajouter
                        </button>
                    </div>
                    <p class="text-xs text-gray-500">Glissez-déposez un enseignant ou utilisez la liste ci-dessus pour en ajouter un second.</p>
                    <p v-if="teachersError" class="text-xs text-rose-600">{{ teachersError }}</p>
                </div>

                <!-- Heures -->
                <div>
                    <label class="block text-base font-medium text-gray-700 mb-1">Heures</label>
                    <input 
                        type="text" 
                        v-model="slotDuration"
                        placeholder="ex : 10.5"
                        class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                    />
                </div>

                <!-- Checkboxes -->
                <div class="space-y-3">
                    <label class="flex items-center space-x-3">
                        <input 
                            type="checkbox" 
                            v-model="evaluation"
                            class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        />
                        <span class="text-base text-gray-700">Évaluation</span>
                    </label>

                    <label class="flex items-center space-x-3">
                        <input 
                            type="checkbox" 
                            v-model="replaced"
                            class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        />
                        <span class="text-base text-gray-700">Remplacé</span>
                    </label>

                    <label class="flex items-center space-x-3">
                        <input 
                            type="checkbox" 
                            v-model="neutralized"
                            class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        />
                        <span class="text-base text-gray-700">Neutralisé</span>
                    </label>
                </div>
            </div>
        </template>

        <template v-slot:footer>
            <button 
                @click="modifyCalendar"
                :disabled="!slotDuration"
                :class="[
                    'w-full py-3 px-4 rounded-lg transition-colors',
                    slotDuration 
                        ? 'bg-emerald-500 text-white hover:bg-emerald-600' 
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                ]"
            >
                Valider
            </button>
        </template>
    </Popup>


    <CloseWithoutSaveConfirmationPopup
        :show="showConfirmation"
        @confirm="confirmClose"
        @cancel="cancelClose"
    />
</template>

<style scoped>
.bg-primary-600 {
    @apply bg-emerald-600;
}

.text-primary-600 {
    @apply text-emerald-600;
}

.focus\:ring-primary-500:focus {
    @apply ring-emerald-500;
}

.focus\:border-primary-500:focus {
    @apply border-emerald-500;
}
</style>
