<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import ListManager from "@/Components/ListManager/ListManager.vue";
import { useLabelsStore } from "@/stores/labelsStore";
import { useRoomService } from "@/services/roomService";
import { Room } from "@/types/models/rooms";
import AddRoomPopup from "@/Features/Popups/Rooms/AddRoomPopup.vue";
import EditRoomPopup from "@/Features/Popups/Rooms/EditRoomPopup.vue";
import DeleteConfirmationPopup from "@/Components/DeleteConfirmationPopup.vue";
import ErrorPopup from "@/Features/Popups/ErrorPopup.vue";

const props = defineProps<{
    selectedRoomIds: number[];
}>();

const emit = defineEmits([
    "select",
    "successfullyAdded",
    "successfullyEdited",
    "successfullyDeleted",
]);

const labelsStore = useLabelsStore();
const roomService = useRoomService();

const rooms = ref<Room[]>([]);
const isAddRoomPopupVisible = ref(false);
const roomToEditId = ref<number | undefined>();
const roomToDeleteId = ref<number | undefined>();
const errorMessage = ref<string | undefined>();

const title = computed(() => labelsStore.getLabel("Salles") ?? "Salles");

const fetchRooms = () => {
    roomService
        .getRooms()
        .then((response) => (rooms.value = response))
        .catch((error) => (errorMessage.value = error));
};

onMounted(() => {
    fetchRooms();
});

const showAddRoomPopup = () => (isAddRoomPopupVisible.value = true);
const hideAddRoomPopup = () => (isAddRoomPopupVisible.value = false);

const showEditRoomPopup = (roomId: number) => (roomToEditId.value = roomId);
const hideEditRoomPopup = () => (roomToEditId.value = undefined);

const showDeleteRoomPopup = (roomId: number) => (roomToDeleteId.value = roomId);
const hideDeleteRoomPopup = () => (roomToDeleteId.value = undefined);

const handleSelect = (roomId: number) => {
    const room = rooms.value.find((item) => item.id === roomId);
    if (room) {
        emit("select", room);
    }
};

const handleSuccessfullyAdded = (room: Room) => {
    hideAddRoomPopup();
    fetchRooms();
    emit("successfullyAdded", room);
};

const handleSuccessfullyEdited = (room: Room) => {
    hideEditRoomPopup();
    fetchRooms();
    emit("successfullyEdited", room);
};

const handleSuccessfullyDeleted = (roomId: number) => {
    hideEditRoomPopup();
    hideDeleteRoomPopup();
    fetchRooms();
    emit("successfullyDeleted", roomId);
};

const handleDeleteRoom = () => {
    if (!roomToDeleteId.value) return;

    roomService
        .deleteRoom(roomToDeleteId.value)
        .then(() => handleSuccessfullyDeleted(roomToDeleteId.value!))
        .catch((error) => (errorMessage.value = error));
};

const resetErrorMessage = () => (errorMessage.value = undefined);
</script>

<template>
    <div class="rooms-list-manager h-full">
        <ListManager
            :title="title"
            hasAdd
            canAdd
            :items="rooms"
            :selectedItemsId="selectedRoomIds"
            @add="showAddRoomPopup"
            @edit="showEditRoomPopup"
            @delete="showDeleteRoomPopup"
            @select="handleSelect"
        />

        <AddRoomPopup
            v-if="isAddRoomPopupVisible"
            @successfullyAdded="handleSuccessfullyAdded"
            @cancel="hideAddRoomPopup"
        />

        <EditRoomPopup
            v-if="roomToEditId"
            :roomId="roomToEditId"
            @successfullyEdited="handleSuccessfullyEdited"
            @successfullyDeleted="handleSuccessfullyDeleted"
            @cancel="hideEditRoomPopup"
        />

        <DeleteConfirmationPopup
            v-if="roomToDeleteId"
            :show="true"
            @delete="handleDeleteRoom"
            @cancel="hideDeleteRoomPopup"
        />

        <ErrorPopup
            v-if="errorMessage"
            :message="errorMessage!"
            @close="resetErrorMessage"
        />
    </div>
</template>
