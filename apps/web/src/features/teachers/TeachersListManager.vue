<script setup lang="ts">
import { errorText } from '@/composables/useErrorMessage';
import ListManager from '@/ui/list/ListManager.vue';
import { Teacher } from '@/types/models/teachers';
import { computed, onMounted, ref, watch } from 'vue';
import { useLabelsStore } from '@/stores/labelsStore';
import { usePendingTeacherStore } from '@/stores/pendingTeacherStore';
import { useTeacherService } from '@/services/teacherService';
import { useTeacherCategories } from '@/features/teachers/useTeacherCategories';
import { categoryOptions } from '@/features/teachers/serviceAdjustments';
import EditTeacherPopup from '@/features/teachers/EditTeacherPopup.vue';
import AddTeacherPopup from '@/features/teachers/AddTeacherPopup.vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import { teacherListDetail } from '@/features/teachers/teacherListDetail';

const labelsStore = useLabelsStore();
const pendingTeacherStore = usePendingTeacherStore();

const props = withDefaults(
  defineProps<{
    yearId: number;
    selectedTeacherIds: number[];
    isActive?: boolean;
  }>(),
  { isActive: true },
);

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

const { categories } = useTeacherCategories();
const categorySelectOptions = computed(() => categoryOptions(categories.value));
const pendingCategoryId = ref<number | null>(null);
const isAddingPendingTeacher = ref(false);

watch(
  [() => props.isActive, teachers],
  ([active, loadedTeachers]) => {
    if (!active || loadedTeachers === undefined) return;
    pendingTeacherStore.syncExistingTeachers(loadedTeachers.map((t) => t.user.id));
  },
  { immediate: true },
);

const pendingUser = computed(() =>
  props.isActive && teachers.value !== undefined
    ? (pendingTeacherStore.pendingUsers[0] ?? null)
    : null,
);

watch(pendingUser, () => {
  pendingCategoryId.value = null;
});

const dismissPendingUser = () => {
  if (!pendingUser.value) return;
  pendingTeacherStore.dismissPendingUser(pendingUser.value.id);
};

const confirmAddPendingUser = async () => {
  if (!pendingUser.value || isAddingPendingTeacher.value) return;
  const userToAdd = pendingUser.value;
  isAddingPendingTeacher.value = true;
  try {
    const added = await teacherService.addTeacher(props.yearId, {
      user: {
        id: userToAdd.id,
        name: `${userToAdd.firstname} ${userToAdd.lastname}`.trim(),
        username: userToAdd.username,
        firstname: userToAdd.firstname,
        lastname: userToAdd.lastname,
        acronym: userToAdd.acronym ?? '',
        email: '',
        roleId: 0,
      },
      categoryId: pendingCategoryId.value,
    });
    pendingTeacherStore.dismissPendingUser(userToAdd.id);
    fetchTeachers();
    emit('successfullyAdded', added);
  } catch (error: unknown) {
    errorMessage.value = errorText(error);
  } finally {
    isAddingPendingTeacher.value = false;
  }
};
</script>

<template>
  <div class="teachers-list-manager h-full w-full">
    <ListManager
      :title="title"
      :items="teacherItems"
      :selected-items-id="selectedTeacherIds"
      has-add
      can-add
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

    <Popup
      v-if="pendingUser"
      :show="true"
      title="Nouveau profil créé"
      @close="dismissPendingUser"
    >
      <div class="flex flex-col gap-4">
        <p class="text-sm text-ink">
          Un profil utilisateur a été créé pour
          <strong>{{ pendingUser.firstname }} {{ pendingUser.lastname }}</strong>
          ({{ pendingUser.username }}). Voulez-vous l'ajouter dans la liste des enseignants ?
        </p>
        <div>
          <label for="pending-teacher-category" class="block text-sm font-medium text-ink mb-1">
            Catégorie (optionnelle)
          </label>
          <select
            id="pending-teacher-category"
            v-model="pendingCategoryId"
            class="w-full rounded-ctl border-slate-300 text-sm focus:border-indigo-500 focus:ring-indigo-500"
          >
            <option
              v-for="option in categorySelectOptions"
              :key="String(option.value)"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn" @click="dismissPendingUser">Ignorer</button>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="isAddingPendingTeacher"
            @click="confirmAddPendingUser"
          >
            {{ isAddingPendingTeacher ? 'Ajout…' : 'Ajouter aux enseignants' }}
          </button>
        </div>
      </div>
    </Popup>
  </div>
</template>
