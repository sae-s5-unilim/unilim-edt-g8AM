<script setup lang="ts">
import { errorText } from '@/composables/useErrorMessage';
import ListManager from '@/ui/list/ListManager.vue';
import { Teacher } from '@/types/models/teachers';
import { computed, onMounted } from 'vue';
import { ref } from 'vue';
import { useLabelsStore } from '@/stores/labelsStore';
import { useTeacherService } from '@/services/teacherService';
import EditTeacherPopup from '@/features/teachers/EditTeacherPopup.vue';
import AddTeacherPopup from '@/features/teachers/AddTeacherPopup.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import { teacherListDetail } from '@/features/teachers/teacherListDetail';

const labelsStore = useLabelsStore();

const props = defineProps<{
  yearId: number;
  selectedTeacherIds: number[];
}>();

const teacherService = useTeacherService();

const teachers = ref<Teacher[] | undefined>();
const errorMessage = ref<string>();
const teacherToDeleteId = ref<number | undefined>();
const teacherToEditId = ref<number | undefined>();
const isAddTeacherPopupVisible = ref(false);

const showEditTeacherPopup = (teacherId: number) => (teacherToEditId.value = teacherId);
const hideEditTeacherPopup = () => (teacherToEditId.value = undefined);

const showDeleteTeacherPopup = (id: number) => (teacherToDeleteId.value = id);
const hideDeleteTeacherPopup = () => (teacherToDeleteId.value = undefined);

const showAddTeacherPopup = () => (isAddTeacherPopupVisible.value = true);
const hideAddTeacherPopup = () => (isAddTeacherPopupVisible.value = false);

const emit = defineEmits([
  'select',
  'successfullyEdited',
  'successfullyDeleted',
  'successfullyAdded',
]);

const fetchTeachers = () => {
  teacherService
    .getTeachers(props.yearId)
    .then((response) => (teachers.value = response))
    .catch((error: unknown) => (errorMessage.value = errorText(error)));
};

onMounted(() => {
  fetchTeachers();
});

const title = computed(() => {
  return labelsStore.getLabel('Enseignants');
});
/** Acronyme et statut sous chaque nom (maquette). */
const teacherItems = computed(() =>
  teachers.value?.map((teacher) => ({ ...teacher, detail: teacherListDetail(teacher) })),
);

const handleSelect = (teacher: Teacher) => {
  emit('select', teacher);
};

const handleDeleteTeacher = (teacherId: number) => {
  teacherService
    .deleteTeacher(teacherId)
    .then(() => {
      hideDeleteTeacherPopup();
      emit('successfullyDeleted', teacherId);
      fetchTeachers();
    })
    .catch((error: unknown) => (errorMessage.value = errorText(error)));
};

const handleSuccessfullyEdited = (teacher: Teacher) => {
  fetchTeachers();
  hideEditTeacherPopup();
  emit('successfullyEdited', teacher);
};

const handleSuccessfullyDeleted = (id: number) => {
  fetchTeachers();
  hideEditTeacherPopup();
  emit('successfullyDeleted', id);
};

const handleSuccessfullyAdded = (teacher: Teacher) => {
  fetchTeachers();
  hideAddTeacherPopup();
  emit('successfullyAdded', teacher);
};

const resetErrorMessage = () => (errorMessage.value = undefined);
</script>

<template>
  <div class="teachers-list-manager h-full w-full">
    <ListManager
      :title="title"
      :items="teacherItems"
      :selected-items-id="selectedTeacherIds"
      @select="handleSelect"
      @edit="showEditTeacherPopup"
      @delete="showDeleteTeacherPopup"
      @add="showAddTeacherPopup"
    />
    <EditTeacherPopup
      v-if="teacherToEditId"
      :teacher-id="teacherToEditId"
      :year-id
      @successfully-edited="handleSuccessfullyEdited"
      @successfully-deleted="handleSuccessfullyDeleted"
      @cancel="hideEditTeacherPopup"
    />

    <AddTeacherPopup
      v-if="isAddTeacherPopupVisible"
      :year-id="props.yearId"
      @successfully-added="handleSuccessfullyAdded"
      @cancel="hideAddTeacherPopup"
    />

    <DeleteConfirmationPopup
      v-if="teacherToDeleteId"
      :item-type="'enseignant'"
      :item-name="
        teachers?.find((t) => t.id === teacherToDeleteId)?.firstname +
          ' ' +
          teachers?.find((t) => t.id === teacherToDeleteId)?.lastname || ''
      "
      :show="true"
      @delete="handleDeleteTeacher(teacherToDeleteId!)"
      @cancel="hideDeleteTeacherPopup"
    />

    <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetErrorMessage" />
  </div>
</template>
