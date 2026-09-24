<script setup lang="ts">
import FormField from "@/Components/Form/FormField.vue";
import FormActions from "@/Components/Form/FormActions.vue";
import FormButton from "@/Components/FormButton.vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";
import { FormInputType } from "@/types/models/utils";
import { useRoomService } from "@/services/roomService";
import { RoomInput } from "@/types/models/rooms";
import { computed, reactive, ref } from "vue";
import { MESSAGES } from "@/constants";
import { useErrorMessage } from "@/composables/useErrorMessage";

const roomService = useRoomService();

const emit = defineEmits(["successfullyAdded", "edited"]);

const room = reactive<RoomInput>({
    name: "",
    seat_capacity: 0,
    computer_capacity: 0,
    exam_capacity: 0,
});

const { errorMessage, setError, resetError } = useErrorMessage();
const nameError = ref<string | undefined>();

const nameField = computed({
    get: () => room.name,
    set: (value: string) => {
        nameError.value = undefined;
        room.name = value;
        emit("edited");
    },
});

const numericField = (field: keyof Omit<RoomInput, "name">) =>
    computed<number | null>({
        get: () => room[field],
        set: (value) => {
            const numericValue = value ?? 0;
            const safeValue = Number.isNaN(Number(numericValue))
                ? 0
                : Math.max(0, Number(numericValue));
            if (room[field] !== safeValue) {
                room[field] = safeValue;
                emit("edited");
            }
        },
    });

const seatCapacityField = numericField("seat_capacity");
const computerCapacityField = numericField("computer_capacity");
const examCapacityField = numericField("exam_capacity");

const handleAdd = async () => {
    if (room.name.trim() === "") {
        nameError.value = MESSAGES.EMPTY_ROOM_NAME_ERROR_MESSAGE;
        return;
    }

    resetError();
    roomService
        .addRoom(room)
        .then((returnedRoom) => emit("successfullyAdded", returnedRoom))
        .catch((error) => setError(error));
};
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormField
            label="Nom de la salle"
            v-model="nameField"
            :error="nameError"
            required
        />
        <FormField
            label="Capacité assise"
            :type="FormInputType.NUMBER"
            min="0"
            v-model="seatCapacityField"
        />
        <FormField
            label="Postes informatiques"
            :type="FormInputType.NUMBER"
            min="0"
            v-model="computerCapacityField"
        />
        <FormField
            label="Capacité examen"
            :type="FormInputType.NUMBER"
            min="0"
            v-model="examCapacityField"
        />
        <FormActions>
            <FormButton
                class="bg-green-500 text-white w-full sm:w-auto"
                @click="handleAdd"
                >Ajouter</FormButton
            >
        </FormActions>
        <ErrorPopup
            v-if="errorMessage"
            :message="errorMessage!"
            @close="resetError"
        />
    </div>
</template>
