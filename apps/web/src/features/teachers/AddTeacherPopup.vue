<script setup lang="ts">
import CloseWithoutSaveConfirmationPopup from '@/ui/popup/CloseWithoutSaveConfirmationPopup.vue';
import { onMounted, ref } from 'vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import AddTeacherForm from '@/features/teachers/AddTeacherForm.vue';
import { User } from '@/types/models/teachers';
import { useUserService } from '@/services/userService';
import { useTeacherService } from '@/services/teacherService';
import { availableAccounts } from '@/features/teachers/teacherAccounts';

const props = defineProps<{ yearId: number }>();

const userService = useUserService();
const teacherService = useTeacherService();

const emit = defineEmits(['cancel', 'successfullyAdded']);

const isCloseWithoutSaveConfirmationPopupVisible = ref(false);
const hasBeenEdited = ref<boolean>(false);
const users = ref<User[] | undefined>();

onMounted(() => fetchUsers());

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

/** Seuls les comptes qui ne sont pas encore enseignants de l'année sont proposés. */
const fetchUsers = () => {
  void Promise.all([userService.getUsers(), teacherService.getTeachers(props.yearId)]).then(
    ([allUsers, teachers]) => {
      users.value = availableAccounts(
        allUsers,
        teachers.map((teacher) => teacher.user.id),
      );
    },
  );
};
</script>

<template>
  <Popup title="Ajouter un enseignant" :show="true" @close="handleCancel">
    <AddTeacherForm
      v-if="users !== undefined"
      :users
      :year-id
      @successfully-added="$emit('successfullyAdded')"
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
