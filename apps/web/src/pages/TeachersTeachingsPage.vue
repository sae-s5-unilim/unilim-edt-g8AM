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
const tabs = computed(() => [
  { key: 'teachings' as const, label: 'Enseignements' },
  { key: 'teachers' as const, label: 'Enseignants' },
  { key: 'rooms' as const, label: 'Salles' },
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
      <!-- Une liste à la fois, sur tous les écrans : on choisit laquelle avec ces onglets. -->
      <div
        class="inline-flex self-start flex-wrap gap-0.5 rounded-ctl border border-slate-300 bg-white p-0.5"
        role="group"
        aria-label="Liste affichée"
      >
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          :aria-pressed="activeTab === tab.key"
          :class="[
            'rounded px-3 py-1.5 text-sm font-semibold',
            activeTab === tab.key ? 'bg-brand text-ink ring-1 ring-ink' : 'text-ink-muted',
          ]"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Les listes restent montées (v-show) : recherche et sélection survivent au changement d'onglet. -->
      <TeachingsListManager
        v-show="activeTab === 'teachings'"
        class="min-h-[500px] h-[70vh]"
        :year-id="yearId"
        :selected-teaching-ids="selectedTeachingIds"
        @update="handleTeachingUpdate"
        @delete="handleTeachingDelete"
      />
      <TeachersListManager
        v-show="activeTab === 'teachers'"
        class="min-h-[500px] h-[70vh]"
        :year-id="yearId"
        :selected-teacher-ids="selectedTeacherIds"
        @update="handleTeacherUpdate"
        @delete="handleTeacherDelete"
      />
      <RoomsListManager
        v-show="activeTab === 'rooms'"
        class="min-h-[500px] h-[70vh]"
        :selected-room-ids="selectedRoomIds"
        @select="handleRoomSelect"
        @successfully-added="handleRoomAdded"
        @successfully-edited="handleRoomEdited"
        @successfully-deleted="handleRoomDeleted"
      />
    </div>
  </AdminLayout>
</template>
