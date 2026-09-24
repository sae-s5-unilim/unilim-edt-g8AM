<script setup lang="ts">
import Popup from "@/Components/Popup/Popup.vue";
import FormButton from "@/Components/FormButton.vue";
import DeleteConfirmationPopup from "@/Components/DeleteConfirmationPopup.vue";
import CloseWithoutSaveConfirmationPopup from "@/Components/CloseWithoutSaveConfirmationPopup.vue";
import { computed, ref, watch } from "vue";
import type { Teacher } from "@/types/models/teachers";

type TeacherPopupValues = Partial<Pick<Teacher, "id" | "firstname" | "lastname">>;

const props = withDefaults(
    defineProps<{
        isEditing?: boolean;
        initialValues?: TeacherPopupValues;
    }>(),
    {
        isEditing: false,
        initialValues: () => ({ firstname: "", lastname: "" }),
    }
);

const emit = defineEmits<{
    (event: "close"): void;
    (event: "add", payload: TeacherPopupValues): void;
    (event: "update", payload: TeacherPopupValues): void;
    (event: "delete", id?: number): void;
}>();

const normalizeValues = (values?: TeacherPopupValues): TeacherPopupValues => ({
    firstname: "",
    lastname: "",
    ...values,
});

const normalizedInitialValues = computed(() => normalizeValues(props.initialValues));

const formData = ref<TeacherPopupValues>(normalizeValues(props.initialValues));
const showDeleteConfirmation = ref(false);
const showCloseConfirmation = ref(false);
const hasChanges = ref(false);

watch(
    () => props.initialValues,
    (newValues) => {
        formData.value = normalizeValues(newValues);
        hasChanges.value = false;
    },
    { deep: true }
);

watch(
    () => formData.value,
    (newValues) => {
        const baseline = normalizedInitialValues.value;
        hasChanges.value = (
            Object.keys(newValues) as Array<keyof TeacherPopupValues>
        ).some((key) => newValues[key] !== baseline[key]);
    },
    { deep: true }
);

const handleClose = () => {
    if (hasChanges.value) {
        showCloseConfirmation.value = true;
        return;
    }

    emit("close");
};

const handleDeleteClick = () => {
    showDeleteConfirmation.value = true;
};

const confirmDelete = () => {
    showDeleteConfirmation.value = false;
    emit("delete", formData.value.id);
};

const confirmClose = () => {
    showCloseConfirmation.value = false;
    emit("close");
};

const cancelConfirmation = () => {
    showDeleteConfirmation.value = false;
    showCloseConfirmation.value = false;
};

const handleSubmit = () => {
    const payload = { ...formData.value };

    if (props.isEditing) {
        emit("update", payload);
    } else {
        emit("add", payload);
    }

    hasChanges.value = false;
};
</script>

<template>
  <Popup
    :title="`${isEditing ? 'Modifier' : 'Ajouter'} un enseignant`"
    :show="true"
    @close="handleClose"
  >
    <div class="flex flex-col gap-6">
      <!-- Prénom -->
      <div class="flex flex-col gap-2">
        <label class="text-lg font-medium">Prénom</label>
        <input 
          v-model="formData.firstname"
          type="text" 
          class="border border-gray-300 rounded-lg p-2"
          placeholder="ex : Jean"
        />
      </div>

      <!-- Nom -->
      <div class="flex flex-col gap-2">
        <label class="text-lg font-medium">Nom</label>
        <input 
          v-model="formData.lastname"
          type="text" 
          class="border border-gray-300 rounded-lg p-2"
          placeholder="ex : Dupont"
        />
      </div>

      <!-- Boutons d'action -->
      <div class="flex gap-4 justify-end">
        <FormButton 
          v-if="isEditing"
          class="bg-red-500 text-white" 
          @click="handleDeleteClick"
        >
          Supprimer
        </FormButton>
        <FormButton 
          class="bg-green-500 text-white"
          @click="handleSubmit"
        >
          {{ isEditing ? 'Sauvegarder' : 'Ajouter' }}
        </FormButton>
      </div>
    </div>
  </Popup>

  <!-- Popups de confirmation -->
  <DeleteConfirmationPopup
    v-if="showDeleteConfirmation"
    :show="showDeleteConfirmation"
    @delete="confirmDelete"
    @cancel="cancelConfirmation"
  />

  <CloseWithoutSaveConfirmationPopup
    v-if="showCloseConfirmation"
    :show="showCloseConfirmation"
    @close="confirmClose"
    @cancel="cancelConfirmation"
  />
</template>
