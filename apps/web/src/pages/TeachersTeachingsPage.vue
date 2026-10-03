<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '@/api/client';
import { useTeacherService } from '@/services/teacherService';
import { useTeachingService } from '@/services/teachingService';

const teacherService = useTeacherService();
const teachingService = useTeachingService();
import AdminLayout from '@/layouts/AdminLayout.vue';
import TeachersListManager from '@/features/teachers/TeachersListManager.vue';
import TeachingsListManager from '@/features/teachings/TeachingsListManager.vue';
import RoomsListManager from '@/features/rooms/RoomsListManager.vue';
import { Teacher } from '@/types/models/teachers';
import { Teaching } from '@/types/models/teachings';
import { Room } from '@/types/models/rooms';

const teachers = ref<Teacher[]>([]);
const teachings = ref<Teaching[]>([]);
const yearId = ref<number>(1);

const selectedTeacherIds = ref<number[]>([]);
const selectedTeachingIds = ref<number[]>([]);
const selectedRoomIds = ref<number[]>([]);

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

// Méthodes pour gérer les popups

const loadTeachings = async () => {
  try {
    teachings.value = await teachingService.getTeachings(yearId.value);
  } catch (error) {
    console.error('Erreur lors du rechargement des enseignements:', error);
  }
};

const handleTeachingUpdate = async (teaching: Teaching) => {
  try {
    await teachingService.updateTeaching(teaching);
    // Rafraîchir la liste
    await loadTeachings();
  } catch (error) {
    console.error('Erreur lors de la mise à jour:', error);
  }
};

const handleTeachingDelete = async (teaching: Teaching) => {
  try {
    await teachingService.deleteTeaching(teaching.id);
    // Rafraîchir la liste
    await loadTeachings();
  } catch (error) {
    console.error('Erreur lors de la suppression:', error);
  }
};

// Méthodes pour gérer les enseignants
const handleTeacherAdd = async (teacher: Partial<Teacher>) => {
  try {
    if (!teacher.user) {
      alert("Choisir d'abord le compte utilisateur de l'enseignant.");
      return;
    }
    await teacherService.addTeacher(yearId.value, { user: teacher.user });
    // Rafraîchir la liste
    await loadTeachers();
  } catch (error) {
    console.error("Erreur lors de l'ajout:", error);
  }
};

const handleTeacherUpdate = async (teacher: Teacher) => {
  try {
    // Le nom d'un enseignant est celui de son compte utilisateur.
    await api.patch(`/users/${teacher.user.id}`, {
      firstName: teacher.firstname,
      lastName: teacher.lastname,
    });
    // Rafraîchir la liste
    await loadTeachers();
  } catch (error) {
    console.error('Erreur lors de la mise à jour:', error);
  }
};

const handleTeacherDelete = async (teacher: Teacher) => {
  try {
    await teacherService.deleteTeacher(teacher.id);
    // Rafraîchir la liste
    await loadTeachers();
  } catch (error) {
    console.error('Erreur lors de la suppression:', error);
  }
};

// Fonction pour recharger les enseignants
const loadTeachers = async () => {
  try {
    teachers.value = await teacherService.getTeachers(yearId.value);
  } catch (error) {
    console.error('Erreur lors du rechargement des enseignants:', error);
  }
};

// État pour le popup d'édition d'enseignement

const activeTab = ref<'teachings' | 'teachers' | 'rooms'>('teachings');

onMounted(async () => {
  try {
    // Récupère les enseignants
    teachers.value = await teacherService.getTeachers(yearId.value);

    // Récupère la liste des enseignements
    teachings.value = await teachingService.getTeachings(yearId.value);
  } catch (e) {
    console.error(e);
    throw e;
  }
});
</script>

<template>
  <AdminLayout>
    <div class="flex flex-col h-full min-h-0 gap-3 sm:gap-4">
      <!-- Onglets responsive pour écrans < xl (14 pouces, tablettes, mobiles) -->
      <div
        class="flex xl:hidden bg-white p-1 rounded-xl shadow-xs border border-slate-200 self-start gap-1 flex-wrap"
      >
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition"
          :class="
            activeTab === 'teachings'
              ? 'bg-pink-100 text-pink-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          "
          @click="activeTab = 'teachings'"
        >
          Enseignements ({{ teachings.length }})
        </button>
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition"
          :class="
            activeTab === 'teachers'
              ? 'bg-pink-100 text-pink-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          "
          @click="activeTab = 'teachers'"
        >
          Enseignants ({{ teachers.length }})
        </button>
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition"
          :class="
            activeTab === 'rooms'
              ? 'bg-pink-100 text-pink-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          "
          @click="activeTab = 'rooms'"
        >
          Salles
        </button>
      </div>

      <!-- Contenu : 3 colonnes sur écrans xl+, plein écran par onglet sur < xl -->
      <div class="flex flex-1 min-h-0 gap-4 sm:gap-6">
        <TeachersListManager
          class="h-full order-1"
          :class="[
            'xl:flex-none xl:w-[15rem] xl:min-w-[15rem]',
            activeTab === 'teachers' ? 'w-full block' : 'hidden xl:block',
          ]"
          :year-id="yearId"
          :selected-teacher-ids="selectedTeacherIds"
          @add="handleTeacherAdd"
          @update="handleTeacherUpdate"
          @delete="handleTeacherDelete"
        />
        <TeachingsListManager
          class="h-full order-2"
          :class="[
            'xl:flex-1 xl:min-w-0',
            activeTab === 'teachings' ? 'w-full block' : 'hidden xl:block',
          ]"
          :year-id="yearId"
          :selected-teaching-ids="selectedTeachingIds"
          @update="handleTeachingUpdate"
          @delete="handleTeachingDelete"
        />
        <RoomsListManager
          class="h-full order-3"
          :class="[
            'xl:flex-none xl:w-[20rem] xl:min-w-[20rem]',
            activeTab === 'rooms' ? 'w-full block' : 'hidden xl:block',
          ]"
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
