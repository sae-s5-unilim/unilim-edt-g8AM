<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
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
const roomsCount = ref(0);
const tabs = computed(() => [
  { key: 'teachings' as const, label: `Enseignements (${teachings.value.length})` },
  { key: 'teachers' as const, label: `Enseignants (${teachers.value.length})` },
  { key: 'rooms' as const, label: `Salles (${roomsCount.value})` },
]);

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
    <div class="flex flex-col gap-3 sm:gap-4 pb-8">
      <!-- Onglets responsive pour écrans < xl (14 pouces, tablettes, mobiles) -->
      <div
        class="inline-flex xl:hidden self-start flex-wrap gap-0.5 rounded-ctl border border-slate-300 bg-white p-0.5"
        role="group"
        aria-label="Liste affichée"
      >
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          :aria-pressed="activeTab === tab.key"
          :class="[
            'rounded px-3 py-1.5 text-xs sm:text-sm font-semibold',
            activeTab === tab.key ? 'bg-brand text-ink ring-1 ring-ink' : 'text-ink-muted',
          ]"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Contenu : disposition en 2 rangées sur écrans xl+, plein écran par onglet sur < xl -->
      <div class="flex flex-col gap-4 sm:gap-6">
        <!-- Rangée du haut : Enseignants + Salles (masquée sous xl quand l'onglet Enseignements est actif) -->
        <div
          class="gap-4 sm:gap-6 min-h-[500px] h-[60vh] flex-shrink-0"
          :class="activeTab === 'teachings' ? 'hidden xl:flex' : 'flex'"
        >
          <TeachersListManager
            class="h-full order-1"
            :class="[
              'xl:flex-1 xl:min-w-0',
              activeTab === 'teachers' ? 'w-full block' : 'hidden xl:block',
            ]"
            :year-id="yearId"
            :selected-teacher-ids="selectedTeacherIds"
            @update="handleTeacherUpdate"
            @delete="handleTeacherDelete"
          />
          <RoomsListManager
            class="h-full order-2"
            :class="[
              'xl:flex-none xl:w-[20rem] xl:min-w-[20rem]',
              activeTab === 'rooms' ? 'w-full block' : 'hidden xl:block',
            ]"
            :selected-room-ids="selectedRoomIds"
            @select="handleRoomSelect"
            @count="roomsCount = $event"
            @successfully-added="handleRoomAdded"
            @successfully-edited="handleRoomEdited"
            @successfully-deleted="handleRoomDeleted"
          />
        </div>

        <!-- Rangée du bas : Enseignements (pleine largeur) -->
        <TeachingsListManager
          class="order-3 min-h-[500px] h-[70vh] flex-shrink-0"
          :class="[
            'xl:block xl:w-full xl:flex-none',
            activeTab === 'teachings' ? 'w-full block' : 'hidden xl:block',
          ]"
          :year-id="yearId"
          :selected-teaching-ids="selectedTeachingIds"
          @update="handleTeachingUpdate"
          @delete="handleTeachingDelete"
        />
      </div>
    </div>
  </AdminLayout>
</template>
