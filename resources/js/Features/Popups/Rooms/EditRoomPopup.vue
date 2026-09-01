<script setup lang="ts">
import { ref } from "vue";
import Popup from "@/Components/Popup/PopupComponent.vue";
import CloseWithoutSaveConfirmationPopup from "@/Components/CloseWithoutSaveConfirmationPopup.vue";
import EditRoomForm from "@/Features/Forms/Rooms/EditRoomForm.vue";

const props = defineProps<{ roomId: number }>();

const emit = defineEmits([
    "cancel",
    "successfullyEdited",
    "successfullyDeleted",
]);

const isCloseWithoutSaveConfirmationPopupVisible = ref(false);
const hasBeenEdited = ref(false);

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

</script>

<template>
    <Popup title="Modifier une salle" :show="true" @close="handleCancel">
        <EditRoomForm
            :roomId
            @successfullyEdited="$emit('successfullyEdited', $event)"
            @successfullyDeleted="$emit('successfullyDeleted', $event)"
            @edited="handleHasBeenEdited"
        />
    </Popup>
    <CloseWithoutSaveConfirmationPopup
        :show="isCloseWithoutSaveConfirmationPopupVisible"
        @close="handleCloseWithoutSaving"
        @cancel="hideCloseWithoutSaveConfirmationPopup"
    />
</template>
