<script setup lang="ts">
import CloseWithoutSaveConfirmationPopup from "@/Components/CloseWithoutSaveConfirmationPopup.vue";
import { onMounted, ref } from "vue";
import Popup from "@/Components/Popup/PopupComponent.vue";
import EditTeachingForm from "@/Features/Forms/Teachings/EditTeachingForm.vue";
import { usePeriodService } from "@/services/periodsService";
import { useTeachingService } from "@/services/teachingService";
import { Period, PeriodType } from "@/types/models/periods";
import { Teaching } from "@/types/models/teachings";

const props = defineProps<{ yearId: number; teachingId: number }>();

const emit = defineEmits([
    "cancel",
    "successfullyEdited",
    "successfullyDeleted",
]);

const isCloseWithoutSaveConfirmationPopupVisible = ref(false);
const hasBeenEdited = ref<boolean>(false);
const teaching = ref<Teaching | undefined>();
const periods = ref<Period[] | undefined>();
const periodsType = ref<PeriodType | undefined>();

onMounted(async () => {
    await fetchPeriods();
    teaching.value = await useTeachingService().getTeaching(props.teachingId, periods.value);
});

const showCloseWithoutSaveConfirmationPopup = () => {
    isCloseWithoutSaveConfirmationPopupVisible.value = true;
};

const hideCloseWithoutSaveConfirmationPopup = () => {
    isCloseWithoutSaveConfirmationPopupVisible.value = false;
};

const handleCancel = () =>
    hasBeenEdited.value
        ? showCloseWithoutSaveConfirmationPopup()
        : emit("cancel");

const handleCloseWithoutSaving = () => {
    hideCloseWithoutSaveConfirmationPopup();
    emit("cancel");
};

const handleHasBeenEdited = () => {
    hasBeenEdited.value = true;
};

const fetchPeriods = async () => {
    periods.value = await usePeriodService().getPeriods(props.yearId);
    periodsType.value = periods.value[0]?.type;
};
</script>

<template>
    <Popup title="Modifier un enseignement" @close="handleCancel" :show="true">
        <EditTeachingForm
            v-if="teaching && periods && periodsType !== undefined"
            :periods
            :periodsType
            :teaching
            @successfullyEdited="$emit('successfullyEdited')"
            @successfullyDeleted="$emit('successfullyDeleted')"
            @edited="handleHasBeenEdited"
        />
        <div v-else class="w-full flex justify-center">
            <div>Chargement...</div>
        </div>
    </Popup>
    <CloseWithoutSaveConfirmationPopup
        :show="isCloseWithoutSaveConfirmationPopupVisible"
        @close="handleCloseWithoutSaving"
        @cancel="hideCloseWithoutSaveConfirmationPopup"
    />
</template>
