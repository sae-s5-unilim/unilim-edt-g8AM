<script setup lang="ts">
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import { onMounted, ref } from 'vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import { User } from '@/types/models/teachers';
import { useUserService } from '@/services/userService';
import EditTeacherForm from '@/features/teachers/EditTeacherForm.vue';
import { Teacher } from '@/types/models/teachers';
import { useTeacherService } from '@/services/teacherService';
import { availableAccounts } from '@/features/teachers/teacherAccounts';

const props = defineProps<{ yearId: number; teacherId: number }>();

const emit = defineEmits(['cancel', 'successfullyEdited', 'successfullyDeleted']);

const userService = useUserService();
const teacherService = useTeacherService();

const isCloseWithoutSaveConfirmationPopupVisible = ref(false);
const hasBeenEdited = ref<boolean>(false);
const teacher = ref<Teacher | undefined>();
const users = ref<User[] | undefined>();

onMounted(async () => {
  await fetchUsers();
});

/**
 * Comptes proposés : ceux qui ne sont pas encore enseignants de l'année, plus celui de l'enseignant
 * modifié.
 */
const fetchUsers = async () => {
  const [allUsers, teachers] = await Promise.all([
    userService.getUsers(),
    teacherService.getTeachers(props.yearId),
  ]);
  const edited = await teacherService.getTeacher(props.teacherId, allUsers);
  users.value = availableAccounts(
    allUsers,
    teachers.map((t) => t.user.id),
    edited.user.id,
  );
  teacher.value = edited;
};

const showCloseWithoutSaveConfirmationPopup = () => {
  isCloseWithoutSaveConfirmationPopupVisible.value = true;
};

const hideCloseWithoutSaveConfirmationPopup = () => {
  isCloseWithoutSaveConfirmationPopupVisible.value = false;
};

const handleCancel = () =>
  hasBeenEdited.value ? showCloseWithoutSaveConfirmationPopup() : emit('cancel');

const handleCloseWithoutSaving = () => {
  hideCloseWithoutSaveConfirmationPopup();
  emit('cancel');
};

const handleHasBeenEdited = () => {
  hasBeenEdited.value = true;
};
</script>

<template>
  <Popup title="Modifier un Enseignant" :show="true" @close="handleCancel">
    <EditTeacherForm
      v-if="teacher && users"
      :users
      :teacher
      :year-id="yearId"
      @successfully-edited="$emit('successfullyEdited')"
      @successfully-deleted="$emit('successfullyDeleted')"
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
