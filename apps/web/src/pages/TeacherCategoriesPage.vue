<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { TeacherCategory } from '@unilim-edt/shared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import Popup from '@/ui/popup/Popup.vue';
import FormField from '@/ui/form/FormField.vue';
import BaseCheckbox from '@/ui/form/BaseCheckbox.vue';
import IconButton from '@/ui/IconButton.vue';
import Icon from '@/ui/Icon.vue';
import { themeColors } from '@/css/theme';
import { errorMessage } from '@/api/client';
import { FormInputType } from '@/types/models/utils';
import { useTeacherCategoryService } from '@/services/teacherCategoryService';
import {
  emptyTeacherCategoryForm,
  parseTeacherCategoryForm,
  teacherCategoryToForm,
  toTeacherCategoryRow,
  type TeacherCategoryForm,
  type TeacherCategoryFormErrors,
} from '@/features/teacherCategories/teacherCategoryForm';

const service = useTeacherCategoryService();

// Le service rejette avec une `Error` qui porte déjà le message de l'API.
const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : errorMessage(error);

const categories = ref<TeacherCategory[]>([]);
const loading = ref(false);
const loadError = ref<string | null>(null);
const rows = computed(() => categories.value.map(toTeacherCategoryRow));

const loadCategories = async () => {
  loading.value = true;
  loadError.value = null;
  try {
    categories.value = await service.getCategories();
  } catch (error) {
    loadError.value = messageOf(error);
  } finally {
    loading.value = false;
  }
};

// Fenêtre d'ajout ou de modification
const isFormOpen = ref(false);
const editing = ref<TeacherCategory | null>(null);
const form = ref<TeacherCategoryForm>(emptyTeacherCategoryForm());
const formErrors = ref<TeacherCategoryFormErrors>({});
const submitError = ref<string | null>(null);
const saving = ref(false);

const openCreate = () => {
  editing.value = null;
  form.value = emptyTeacherCategoryForm();
  formErrors.value = {};
  submitError.value = null;
  isFormOpen.value = true;
};

const openEdit = (id: number) => {
  const category = categories.value.find((c) => c.id === id);
  if (!category) return;
  editing.value = category;
  form.value = teacherCategoryToForm(category);
  formErrors.value = {};
  submitError.value = null;
  isFormOpen.value = true;
};

const closeForm = () => {
  if (saving.value) return;
  isFormOpen.value = false;
  editing.value = null;
};

const submitForm = async () => {
  submitError.value = null;
  const parsed = parseTeacherCategoryForm(form.value);
  if (!parsed.ok) {
    formErrors.value = parsed.errors;
    return;
  }
  formErrors.value = {};
  saving.value = true;
  try {
    if (editing.value) await service.updateCategory(editing.value.id, parsed.input);
    else await service.createCategory(parsed.input);
    saving.value = false;
    closeForm();
    await loadCategories();
  } catch (error) {
    submitError.value = messageOf(error);
  } finally {
    saving.value = false;
  }
};

// Confirmation de suppression
const toDelete = ref<TeacherCategory | null>(null);
const deleteError = ref<string | null>(null);
const deleting = ref(false);

const askDelete = (id: number) => {
  toDelete.value = categories.value.find((c) => c.id === id) ?? null;
  deleteError.value = null;
};

const closeDelete = () => {
  if (deleting.value) return;
  toDelete.value = null;
  deleteError.value = null;
};

const confirmDelete = async () => {
  if (!toDelete.value) return;
  deleting.value = true;
  deleteError.value = null;
  try {
    await service.deleteCategory(toDelete.value.id);
    deleting.value = false;
    closeDelete();
    await loadCategories();
  } catch (error) {
    deleteError.value = messageOf(error);
  } finally {
    deleting.value = false;
  }
};

const thClass = 'px-4 py-3 text-left text-xs font-semibold text-ink-muted uppercase tracking-wider';

const teacherCountLabel = (count: number): string =>
  count === 1 ? '1 enseignant' : `${count} enseignants`;

onMounted(() => {
  void loadCategories();
});
</script>

<template>
  <AdminLayout>
    <div class="flex flex-col gap-4 py-2">
      <div class="page-head">
        <h1 class="page-title">Catégories de personnel</h1>
        <button type="button" class="btn btn-primary" @click="openCreate">
          <Icon name="Plus" :size="16" color="currentColor" />
          Ajouter une catégorie
        </button>
      </div>

      <div v-if="loading && categories.length === 0" class="state-empty">
        <div
          class="w-10 h-10 border-4 border-slate-300 border-t-brand-ink rounded-full animate-spin"
        ></div>
        <p>Chargement des catégories…</p>
      </div>

      <div
        v-else-if="loadError"
        class="banner-error flex flex-wrap items-center gap-3"
        role="alert"
      >
        <Icon name="AlertCircle" :size="20" color="currentColor" class="flex-shrink-0" />
        <span class="flex-1">{{ loadError }}</span>
        <button type="button" class="btn btn-sm" @click="loadCategories">Réessayer</button>
      </div>

      <div v-else-if="rows.length === 0" class="state-empty">
        <Icon name="Users" :size="24" color="currentColor" />
        <h2 class="text-base font-bold text-ink">Aucune catégorie de personnel</h2>
        <p>Ajoutez une catégorie pour l'attribuer ensuite aux enseignants.</p>
      </div>

      <template v-else>
        <div class="table-scroll card w-full">
          <table
            class="min-w-full divide-y divide-slate-200 text-sm"
            aria-label="Catégories de personnel"
          >
            <thead class="table-head">
              <tr>
                <th scope="col" :class="thClass">Catégorie</th>
                <th scope="col" :class="thClass">Heures dues (éq. TD)</th>
                <th scope="col" :class="thClass">Max / semaine</th>
                <th scope="col" :class="thClass">Max / jour</th>
                <th scope="col" :class="thClass">Cours d'affilée</th>
                <th scope="col" :class="thClass">Regrouper les jours</th>
                <th scope="col" :class="thClass">Enseignants</th>
                <th scope="col" :class="thClass">Actions</th>
              </tr>
            </thead>
            <tbody class="bg-white divide-y divide-slate-100">
              <tr v-for="row in rows" :key="row.id">
                <td class="px-4 py-3 whitespace-nowrap font-semibold text-ink">{{ row.name }}</td>
                <td
                  class="px-4 py-3 whitespace-nowrap"
                  :class="{ 'text-ink-muted': row.dueHours === 'aucune' }"
                >
                  {{ row.dueHours }}
                </td>
                <td class="px-4 py-3 whitespace-nowrap">{{ row.weeklyMaxHours }}</td>
                <td class="px-4 py-3 whitespace-nowrap">{{ row.dailyMaxHours }}</td>
                <td class="px-4 py-3 whitespace-nowrap">{{ row.maxConsecutiveCourses }}</td>
                <td class="px-4 py-3 whitespace-nowrap">{{ row.groupDays }}</td>
                <td class="px-4 py-3 whitespace-nowrap">{{ row.teacherCount }}</td>
                <td class="px-4 py-3 whitespace-nowrap">
                  <div class="flex gap-1.5">
                    <IconButton
                      icon-class="Pencil"
                      :bg-color="themeColors.edit.DEFAULT"
                      small
                      :title="`Modifier ${row.name}`"
                      :aria-label="`Modifier ${row.name}`"
                      @click="openEdit(row.id)"
                    />
                    <IconButton
                      icon-class="Trash2"
                      bg-color="#fde8e8"
                      :icon-color="themeColors.danger.DEFAULT"
                      small
                      :title="`Supprimer ${row.name}`"
                      :aria-label="`Supprimer ${row.name}`"
                      @click="askDelete(row.id)"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="text-sm text-ink-muted">
          Les heures dues servent à la page Service ; les maximums et le regroupement des jours sont
          des contraintes du solveur. Une catégorie attribuée à des enseignants ne peut pas être
          supprimée.
        </p>
      </template>
    </div>

    <Popup
      :show="isFormOpen"
      :title="editing ? 'Modifier une catégorie' : 'Ajouter une catégorie'"
      custom-class="max-w-[440px]"
      @close="closeForm"
    >
      <form class="flex flex-col gap-4" novalidate @submit.prevent="submitForm">
        <FormField
          v-model="form.name"
          label="Nom"
          required
          maxlength="60"
          :error="formErrors.name"
        />
        <FormField
          v-model="form.dueHours"
          :type="FormInputType.NUMBER"
          label="Heures dues (éq. TD)"
          hint="Laisser vide si la catégorie n'a pas d'heures dues."
          min="0"
          step="0.5"
          :error="formErrors.dueHours"
        />
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            v-model="form.weeklyMaxHours"
            :type="FormInputType.NUMBER"
            label="Max d'heures / semaine"
            required
            min="1"
            max="60"
            :error="formErrors.weeklyMaxHours"
          />
          <FormField
            v-model="form.dailyMaxHours"
            :type="FormInputType.NUMBER"
            label="Max d'heures / jour"
            required
            min="1"
            max="12"
            :error="formErrors.dailyMaxHours"
          />
        </div>
        <FormField
          v-model="form.maxConsecutiveCourses"
          :type="FormInputType.NUMBER"
          label="Cours d'affilée au plus"
          required
          min="1"
          max="12"
          :error="formErrors.maxConsecutiveCourses"
        />
        <BaseCheckbox
          v-model="form.groupDays"
          label="Regrouper ses cours sur le moins de jours possible"
        />

        <div v-if="submitError" class="banner-error" role="alert">{{ submitError }}</div>

        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" class="btn" :disabled="saving" @click="closeForm">Annuler</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">
            {{ editing ? 'Enregistrer' : 'Ajouter' }}
          </button>
        </div>
      </form>
    </Popup>

    <Popup
      :show="toDelete !== null"
      title="Supprimer une catégorie"
      custom-class="max-w-sm"
      @close="closeDelete"
    >
      <div v-if="toDelete" class="flex flex-col gap-4">
        <p class="text-sm text-ink">
          Supprimer la catégorie « {{ toDelete.name }} » ? Cette action est irréversible.
        </p>
        <p v-if="toDelete.teacherCount > 0" class="text-sm text-ink-muted">
          Elle est attribuée à {{ teacherCountLabel(toDelete.teacherCount) }} : changez d'abord leur
          catégorie.
        </p>
        <div v-if="deleteError" class="banner-error" role="alert">{{ deleteError }}</div>
        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" class="btn" :disabled="deleting" @click="closeDelete">
            Annuler
          </button>
          <button type="button" class="btn btn-danger" :disabled="deleting" @click="confirmDelete">
            Supprimer
          </button>
        </div>
      </div>
    </Popup>
  </AdminLayout>
</template>
