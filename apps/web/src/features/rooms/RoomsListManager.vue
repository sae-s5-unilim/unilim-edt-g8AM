<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import ListManager from '@/ui/list/ListManager.vue';
import { useLabelsStore } from '@/stores/labelsStore';
import { useRoomService } from '@/services/roomService';
import { Room } from '@/types/models/rooms';
import AddRoomPopup from '@/features/rooms/AddRoomPopup.vue';
import EditRoomPopup from '@/features/rooms/EditRoomPopup.vue';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { roomListDetail } from '@/features/rooms/roomListDetail';

defineProps<{
  selectedRoomIds: number[];
}>();

const emit = defineEmits([
  'select',
  'successfullyAdded',
  'successfullyEdited',
  'successfullyDeleted',
  'count',
]);

const labelsStore = useLabelsStore();
const roomService = useRoomService();

const rooms = ref<Room[]>([]);
const isAddRoomPopupVisible = ref(false);
const roomToEditId = ref<number | undefined>();
const roomToDeleteId = ref<number | undefined>();
const errorMessage = ref<string | undefined>();

const title = computed(() => labelsStore.getLabel('Salles') ?? 'Salles');
/** Places et postes sous chaque salle (maquette). */
const roomItems = computed(() =>
  rooms.value.map((room) => ({ ...room, detail: roomListDetail(room) })),
);

// Le nombre de salles s'affiche dans l'onglet de la page, comme pour les autres listes.
watch(
  () => rooms.value.length,
  (count) => emit('count', count),
);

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
    emit('select', room);
  }
};

const handleSuccessfullyAdded = (room: Room) => {
  hideAddRoomPopup();
  fetchRooms();
  emit('successfullyAdded', room);
};

const handleSuccessfullyEdited = (room: Room) => {
  hideEditRoomPopup();
  fetchRooms();
  emit('successfullyEdited', room);
};

const handleSuccessfullyDeleted = (roomId: number) => {
  hideEditRoomPopup();
  hideDeleteRoomPopup();
  fetchRooms();
  emit('successfullyDeleted', roomId);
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
      has-add
      can-add
      :items="roomItems"
      :selected-items-id="selectedRoomIds"
      @add="showAddRoomPopup"
      @edit="showEditRoomPopup"
      @delete="showDeleteRoomPopup"
      @select="handleSelect"
    />

    <AddRoomPopup
      v-if="isAddRoomPopupVisible"
      @successfully-added="handleSuccessfullyAdded"
      @cancel="hideAddRoomPopup"
    />

    <EditRoomPopup
      v-if="roomToEditId"
      :room-id="roomToEditId"
      @successfully-edited="handleSuccessfullyEdited"
      @successfully-deleted="handleSuccessfullyDeleted"
      @cancel="hideEditRoomPopup"
    />

    <DeleteConfirmationPopup
      v-if="roomToDeleteId"
      :show="true"
      @delete="handleDeleteRoom"
      @cancel="hideDeleteRoomPopup"
    />

    <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetErrorMessage" />
  </div>
</template>
