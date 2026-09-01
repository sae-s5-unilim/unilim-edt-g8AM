<script setup lang="ts">
import { onMounted, ref } from "vue";
import axios from "axios";
import AdminLayout from "@/Layouts/AdminLayout.vue";
import TeachersListManager from "../Features/ListManagers/TeachersListManager.vue";
import TeachingsListManager from "../Features/ListManagers/TeachingsListManager.vue";
import RoomsListManager from "../Features/ListManagers/RoomsListManager.vue";
import { Teacher } from "@/types/models/teachers";
import { Teaching } from "@/types/models/teachings";
import { Room } from "@/types/models/rooms";

import { EditedItem, EditedItemStatus } from "@/types/models/utils";

const teachers = ref<Teacher[]>([]);
const teachings = ref<Teaching[]>([]);
const yearId = ref<number>(1);

const selectedTeacherIds = ref<number[]>([]);
const selectedTeachingIds = ref<number[]>([]);
const selectedRoomIds = ref<number[]>([]);
const errorMessage = ref("");
const isErrorPopupVisible = ref(false);
const modifications = ref<EditedItem[] | undefined>();
const isSaveConfirmationPopupVisible = ref(false);

const buttonClicked = ref(false);

const handleRoomSelect = (room: Room) => {
  selectedRoomIds.value = [room.id];
};

const handleRoomAdded = (room: Room) => {
  selectedRoomIds.value = [room.id];
};

const handleRoomEdited = (room: Room) => {
  selectedRoomIds.value = [room.id];
};

const handleRoomDeleted = (roomId: number) => {
  selectedRoomIds.value = selectedRoomIds.value.filter((id) => id !== roomId);
};

const fetchModifications = () => {
  modifications.value = [
    ...(
      teachers.value.find((teacher) =>
        selectedTeacherIds.value.includes(teacher.id)
      )?.teachings || []
    )
      .filter(
        (teaching) => !selectedTeachingIds.value.includes(teaching.id)
      )
      .map((teaching) => ({
        ...teaching,
        editStatus: EditedItemStatus.DELETED,
      })),
    ...selectedTeachingIds.value
      .filter((id) => {
        const teaching = teachings.value.find((t) => t.id === id);
        return (
          teaching &&
          !teachers.value
            .find((teacher) =>
              selectedTeacherIds.value.includes(teacher.id)
            )
            ?.teachings?.some((t) => t.id === id)
        );
      })
      .map((id) => {
        const teaching = teachings.value.find((t) => t.id === id)!;
        return {
          ...teaching,
          editStatus: EditedItemStatus.ADDED,
        };
      }),
  ];
};

const handleTeacherSelect = (selectedItemId: number) => {
  if (!selectedTeacherIds.value.length) {
    if (selectedTeacherIds.value.includes(selectedItemId)) {
      selectedTeacherIds.value = selectedTeacherIds.value.filter(
        (id) => id !== selectedItemId
      );
      selectedTeachingIds.value = [];
    } else {
      selectedTeacherIds.value = [selectedItemId];
      selectedTeachingIds.value =
        teachers.value
          .find((teacher) => teacher.id === selectedItemId)
          ?.teachings?.map((teaching) => teaching.id) || [];
    }
  } else {
    if (!selectedTeacherIds.value.includes(selectedItemId)) {
      if (modifications.value?.length) {
        showSaveConfirmationPopup();
      } else {
        if (selectedTeacherIds.value.includes(selectedItemId)) {
          selectedTeacherIds.value = selectedTeacherIds.value.filter(
            (id) => id !== selectedItemId
          );
          selectedTeachingIds.value = [];
        } else {
          selectedTeacherIds.value = [selectedItemId];
          selectedTeachingIds.value =
            teachers.value
              .find((teacher) => teacher.id === selectedItemId)
              ?.teachings?.map((teaching) => teaching.id) || [];
        }
      }
    }
  }
};

const handleTeachingSelect = (selectedItemId: number) => {
  if (selectedTeacherIds.value.length) {
    if (selectedTeachingIds.value.includes(selectedItemId)) {
      selectedTeachingIds.value = selectedTeachingIds.value.filter(
        (id) => id !== selectedItemId
      );
    } else {
      selectedTeachingIds.value = [
        ...selectedTeachingIds.value,
        selectedItemId,
      ];
    }
  }
};

const handleTeachingAdded = async () => {
  // Rafraîchir la liste des teachings
  const teachingsResponse = await axios.get(`/api/teachings/${yearId}`);
  teachings.value = teachingsResponse.data.map((teaching: any) => {
    return {
      id: teaching.id,
      name: teaching.title,
      // period: periods.value.find((period) => period.id === teaching.semester || teaching.trimester),
      year: teaching.year_id,
      semester: teaching.semester,
      trimester: teaching.trimester,
      apogee_code: teaching.apogee_code,
      initial_cm: teaching.tp_hours_initial,
      initial_td: teaching.td_hours_initial,
      initial_tp: teaching.tp_hours_initial,
      continuing_cm: teaching.cm_hours_continued,
      continuing_td: teaching.td_hours_continued,
      continuing_tp: teaching.tp_hours_continued
    };
  });
}

const showSaveConfirmationPopup = () => {
  fetchModifications();
  isSaveConfirmationPopupVisible.value = true;
};

const hideSaveConfirmationPopup = () => {
  isSaveConfirmationPopupVisible.value = false;
};

const handleSave = async () => {
  fetchModifications();
  if (modifications.value) {
    for (const modification of modifications.value) {
      if (modification.editStatus === EditedItemStatus.ADDED) {
        const response = await axios.post(
          `/api/enseignant/enseignement/${teachers.value.find((teacher) =>
            selectedTeacherIds.value.includes(teacher.id)
          )?.id
          }/${modification.id}`
        );
      } else if (modification.editStatus === EditedItemStatus.DELETED) {
        const response = await axios.delete(
          `/api/enseignant/enseignement/${teachers.value.find((teacher) =>
            selectedTeacherIds.value.includes(teacher.id)
          )?.id
          }/${modification.id}`
        );
      }
    }
  }
};

const handleQuitWithoutSave = () => {
};

const handleCancel = () => {
  selectedTeachingIds.value =
    teachers.value
      .find((teacher) => teacher.id === selectedTeacherIds.value[0])
      ?.teachings?.map((teaching) => teaching.id) || [];
};

const showErrorPopup = (message: string) => {
  errorMessage.value = message;
  isErrorPopupVisible.value = true;
};

const hideErrorPopup = () => {
  isErrorPopupVisible.value = false;
};

// Méthodes pour gérer les popups
const openEditTeachingPopup = (teaching: Teaching) => {
  selectedTeaching.value = teaching;
  showEditTeachingPopup.value = true;
};

const loadTeachings = async () => {
  try {
    const response = await axios.get(`/api/teachings/${yearId}`);
    teachings.value = response.data;
  } catch (error) {
    console.error('Erreur lors du rechargement des enseignements:', error);
  }
};

const handleTeachingUpdate = async (teaching: Teaching) => {
  try {
    await axios.put(`/api/teachings/${teaching.id}`, teaching);
    // Rafraîchir la liste
    await loadTeachings();
  } catch (error) {
    console.error('Erreur lors de la mise à jour:', error);
  }
};

const handleTeachingDelete = async (teaching: Teaching) => {
  try {
    await axios.delete(`/api/teachings/${teaching.id}`);
    // Rafraîchir la liste
    await loadTeachings();
  } catch (error) {
    console.error('Erreur lors de la suppression:', error);
  }
};

// Méthodes pour gérer les enseignants
const handleTeacherAdd = async (teacher: Partial<Teacher>) => {
  try {
    await axios.post('/api/enseignants', {
      first_name: teacher.firstname,
      last_name: teacher.lastname,
      // Ajoutez d'autres champs si nécessaire
    });
    // Rafraîchir la liste
    await loadTeachers();
  } catch (error) {
    console.error('Erreur lors de l\'ajout:', error);
  }
};

const handleTeacherUpdate = async (teacher: Teacher) => {
  try {
    await axios.put(`/api/enseignants/${teacher.id}`, {
      first_name: teacher.firstname,
      last_name: teacher.lastname,
      // Ajoutez d'autres champs si nécessaire
    });
    // Rafraîchir la liste
    await loadTeachers();
  } catch (error) {
    console.error('Erreur lors de la mise à jour:', error);
  }
};

const handleTeacherDelete = async (teacher: Teacher) => {
  try {
    await axios.delete(`/api/enseignants/${teacher.id}`);
    // Rafraîchir la liste
    await loadTeachers();
  } catch (error) {
    console.error('Erreur lors de la suppression:', error);
  }
};

// Fonction pour recharger les enseignants
const loadTeachers = async () => {
  try {
    const response = await axios.get(`/api/teachers/${yearId.value}`);
    teachers.value = response.data.map((teacher: any) => ({
      id: teacher.id,
      name: `${teacher.first_name} ${teacher.last_name}`,
      firstname: teacher.first_name,
      lastname: teacher.last_name,
      code: teacher.acronym,
    }));
  } catch (error) {
    console.error('Erreur lors du rechargement des enseignants:', error);
  }
};

// État pour le popup d'édition d'enseignement
const selectedTeaching = ref<Teaching | null>(null);
const showEditTeachingPopup = ref(false);

onMounted(async () => {
  try {
    // Récupère les enseignants
    const teachersResponse = await axios.get(`/api/teachers/${yearId.value}`);
    teachers.value = teachersResponse.data.map((teacher: any) => ({
      id: teacher.id,
      name: `${teacher.first_name} ${teacher.last_name}`,
      firstname: teacher.first_name,
      lastname: teacher.last_name,
      code: teacher.acronym,
    }));

    // Récupère la liste des enseignements
    const response = await axios.get(`/api/teachings/${yearId.value}`);
    teachings.value = response.data;
  } catch (e) {
    console.error(e);
    throw e;
  }
})
</script>

<template>
  <AdminLayout>
    <div class="flex flex-col h-full">
      <div class="flex flex-1 min-h-0 gap-6">
        <TeachersListManager
          class="flex-none w-[15rem] min-w-[15rem] h-full order-1"
          :year-id="yearId"
          :selected-teacher-ids="selectedTeacherIds"
          @add="handleTeacherAdd"
          @update="handleTeacherUpdate"
          @delete="handleTeacherDelete"
        />
        <TeachingsListManager
          title="Liste des Enseignements"
          class="flex-1 min-w-0 h-full order-2"
          :year-id="yearId"
          :selected-teaching-ids="selectedTeachingIds"
          @update="handleTeachingUpdate"
          @delete="handleTeachingDelete"
        />
        <RoomsListManager
          class="flex-none w-[20rem] min-w-[20rem] h-full order-3"
          :selected-room-ids="selectedRoomIds"
          @select="handleRoomSelect"
          @successfully-added="handleRoomAdded"
          @successfully-edited="handleRoomEdited"
          @successfully-deleted="handleRoomDeleted"
        />
      </div>
    </div>
  </AdminLayout>
</template>
