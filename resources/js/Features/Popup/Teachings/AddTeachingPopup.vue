<script setup lang="ts">
import FormButton from '@/Components/FormButton.vue';
import CloseWithoutSaveConfirmationPopup from '@/Components/CloseWithoutSaveConfirmationPopup.vue';
import type { Teaching } from '@/types/models/teachings';
import { ref } from 'vue';
import TeachingPopup from './TeachingPopup.vue';
import axios from 'axios';

const props = defineProps<{
    show: boolean;
    year: string;
}>();
const emit = defineEmits(['close', 'cancel', 'teaching-added']);

const teaching = ref<Teaching>({
  id: 0,
  semester: 0,
  trimester: 0,
  teachers: [],
  name: '',
  apogee_code: '',
  initial_cm: 0,
  initial_td: 0,
  initial_tp: 0,
  continuing_cm: 0,
  continuing_td: 0,
  continuing_tp: 0,
});

const isCloseWithoutSaveConfirmationPopupVisible = ref(false);

const showCloseWithoutSaveConfirmationPopup = () => {
    isCloseWithoutSaveConfirmationPopupVisible.value = true;
};

const hideCloseWithoutSaveConfirmationPopup = () => {
    isCloseWithoutSaveConfirmationPopupVisible.value = false;
};

const handleUpdateTeachingName = (name: string) => {
    teaching.value.name = name;
};

const handleUpdateApogeeCode = (apogeeCode: string) => {
    teaching.value.apogee_code = apogeeCode;
};

const handleUpdateInitialCM = (initialCM: number) => {
    teaching.value.initial_cm = initialCM;
};

const handleUpdateInitialTD = (initialTD: number) => {
    teaching.value.initial_td = initialTD;
};

const handleUpdateInitialTP = (initialTP: number) => {
    teaching.value.initial_tp = initialTP;
};

const handleUpdateContinuingCM = (continuingCM: number) => {
    teaching.value.continuing_cm = continuingCM;
};

const handleUpdateContinuingTD = (continuingTD: number) => {
    teaching.value.continuing_td = continuingTD;
};

const handleUpdateContinuingTP = (continuingTP: number) => {
    teaching.value.continuing_tp = continuingTP;
};

const handleUpdateSemester = (semester: number) => {
    teaching.value.semester = semester;
};

const handleClose = () => {
    if (
        teaching.value.name !== '' ||
        teaching.value.apogee_code !== '' ||
        teaching.value.initial_cm !== 0 ||
        teaching.value.initial_td !== 0 ||
        teaching.value.initial_tp !== 0 ||
        teaching.value.continuing_cm !== 0 ||
        teaching.value.continuing_td !== 0 ||
        teaching.value.continuing_tp !== 0 ||
        teaching.value.semester !== 0
    ) {
        showCloseWithoutSaveConfirmationPopup();
    } else {
        emit('close');
    }
};

const handleCloseWithoutSaving = () => {
    hideCloseWithoutSaveConfirmationPopup();
    emit('cancel');
};

const handleAdd = async () => {
    try {
        const response = await axios.post(`/api/teachings/${props.year}`, {
            title: teaching.value.name,
            apogee_code: teaching.value.apogee_code,
            semester: teaching.value.semester,
            cm_hours_initial: teaching.value.initial_cm,
            td_hours_initial: teaching.value.initial_td,
            tp_hours_initial: teaching.value.initial_tp,
            cm_hours_continued: teaching.value.continuing_cm,
            td_hours_continued: teaching.value.continuing_td,
            tp_hours_continued: teaching.value.continuing_tp
        });

        emit('teaching-added', response.data);
        emit('close');
    } catch (error) {
        console.error('Error adding teaching:', error);
        // Here you could add error handling UI feedback
    }
};
</script>

<template>
    <TeachingPopup
        title="Ajouter un enseignement"
        :teaching="teaching"
        :show="props.show"
        @updateTeachingName="handleUpdateTeachingName"
        @updateApogeeCode="handleUpdateApogeeCode"
        @updateInitialCM="handleUpdateInitialCM"
        @updateInitialTD="handleUpdateInitialTD"
        @updateInitialTP="handleUpdateInitialTP"
        @updateContinuingCM="handleUpdateContinuingCM"
        @updateContinuingTD="handleUpdateContinuingTD"
        @updateContinuingTP="handleUpdateContinuingTP"
        @updateSemester="handleUpdateSemester"
        @close="handleClose"
    >
        <FormButton class="bg-green-500 text-white" @click="handleAdd">Ajouter</FormButton>
    </TeachingPopup>
    <CloseWithoutSaveConfirmationPopup
        :show="isCloseWithoutSaveConfirmationPopupVisible"
        @close="handleCloseWithoutSaving"
        @cancel="hideCloseWithoutSaveConfirmationPopup"
    />
</template>