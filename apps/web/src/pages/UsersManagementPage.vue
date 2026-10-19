<template>
  <AdminLayout>
    <div class="container mx-auto p-3 sm:p-6">
      <div class="flex justify-between items-center mb-4 sm:mb-6">
        <h1 class="text-xl sm:text-2xl font-bold">Gestion des Utilisateurs</h1>
        <IconButton
          icon-class="UserPlus"
          bg-color="#007AFF"
          icon-color="white"
          tooltip="Ajouter un utilisateur"
          @click="openCreateModal"
        />
      </div>

      <!-- Table des utilisateurs -->
      <div class="bg-white shadow-md rounded-lg overflow-x-auto w-full">
        <table class="min-w-full divide-y divide-gray-200">
          <thead class="bg-gray-50">
            <tr>
              <th
                class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Nom d'utilisateur
              </th>
              <th
                class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Acronyme
              </th>
              <th
                class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Nom
              </th>
              <th
                class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Email
              </th>
              <th
                class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Rôle
              </th>
              <th
                class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-gray-200">
            <tr
              v-for="user in users"
              :key="user.id"
              :class="{ 'bg-yellow-50': !user.has_password }"
            >
              <td class="px-6 py-4 whitespace-nowrap">
                {{ user.username }}
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800"
                >
                  {{ user.acronym }}
                </span>
              </td>
              <td class="px-6 py-4 whitespace-nowrap">{{ user.firstname }} {{ user.lastname }}</td>
              <td class="px-6 py-4 whitespace-nowrap">
                {{ user.email }}
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                  :class="getRoleClass(user.role.name)"
                >
                  {{ user.role.name }}
                </span>
              </td>
              <td class="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                <div class="flex gap-2">
                  <IconButton
                    icon-class="Edit2"
                    bg-color="#007AFF"
                    icon-color="white"
                    small
                    tooltip="Modifier"
                    @click="openEditModal(user)"
                  />
                  <IconButton
                    icon-class="KeyRound"
                    :bg-color="user.has_password ? '#007AFF' : '#FF9500'"
                    :disabled="user.is_admin"
                    icon-color="white"
                    small
                    tooltip="Gérer le mot de passe"
                    @click="confirmResetPwd(user)"
                  />
                  <IconButton
                    icon-class="BookOpen"
                    bg-color="#34C759"
                    icon-color="white"
                    small
                    tooltip="Affectations aux enseignements"
                    @click="$router.push('/configurations/enseignements')"
                  />
                  <IconButton
                    icon-class="Trash2"
                    bg-color="#FF3B30"
                    icon-color="white"
                    small
                    tooltip="Supprimer"
                    :disabled="user.is_admin"
                    @click="confirmDelete(user)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Modal de création/modification -->
      <Popup
        v-if="isModalOpen"
        :show="true"
        :title="editingUser ? 'Modifier un utilisateur' : 'Ajouter un utilisateur'"
        @close="closeModal"
      >
        <form class="space-y-4" @submit.prevent="handleSubmit">
          <div>
            <label class="block text-sm font-medium text-gray-700">Nom d'utilisateur</label>
            <input
              v-model="form.username"
              type="text"
              required
              class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700"
              >Acronyme (2 à 3 caractères)</label
            >
            <input
              v-model="form.acronym"
              type="text"
              required
              minlength="2"
              maxlength="3"
              class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700">Prénom</label>
            <input
              v-model="form.firstname"
              type="text"
              required
              class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700">Nom</label>
            <input
              v-model="form.lastname"
              type="text"
              required
              class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700">Email</label>
            <input
              v-model="form.email"
              type="email"
              required
              class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <div v-if="!form.is_admin">
            <label class="block text-sm font-medium text-gray-700">Rôle</label>
            <select
              v-model="form.role_id"
              required
              class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            >
              <option v-for="role in getRolesWithUser(editingUser)" :key="role.id" :value="role.id">
                {{ role.name }}
              </option>
            </select>
          </div>

          <div class="mt-6 flex justify-end space-x-3">
            <button
              type="button"
              class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              @click="closeModal"
            >
              Annuler
            </button>
            <button
              type="submit"
              class="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
            >
              {{ editingUser ? 'Modifier' : 'Ajouter' }}
            </button>
          </div>
        </form>
      </Popup>

      <!-- Modal de confirmation de la création d'un administrateur -->
      <Popup
        v-if="isAdminConfirmOpen"
        :show="true"
        title="Confirmer la création d'un administrateur"
        @close="closeAdminConfirm"
      >
        <p class="text-sm text-gray-500 mb-4">
          Un administrateur peut tout modifier dans l'application, y compris les utilisateurs et
          leurs droits. Êtes-vous sûr de vouloir créer
          {{ form.firstname }} {{ form.lastname }} comme administrateur ?
        </p>

        <div class="flex justify-end space-x-3">
          <button
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            @click="closeAdminConfirm"
          >
            Annuler
          </button>
          <button
            class="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700"
            @click="confirmAdminCreation"
          >
            Créer l'administrateur
          </button>
        </div>
      </Popup>

      <!-- Modal de confirmation de suppression -->
      <Popup
        v-if="isDeleteModalOpen"
        :show="true"
        title="Confirmer la suppression"
        @close="closeDeleteModal"
      >
        <p class="text-sm text-gray-500 mb-4">
          Êtes-vous sûr de vouloir supprimer cet utilisateur ? Cette action est irréversible.
        </p>

        <div class="flex justify-end space-x-3">
          <button
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            @click="closeDeleteModal"
          >
            Annuler
          </button>
          <button
            class="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700"
            @click="deleteUser"
          >
            Supprimer
          </button>
        </div>
      </Popup>

      <!-- Modal de confirmation de suppression -->
      <Popup
        v-if="isResetPwdModalOpen"
        :show="true"
        title="Confirmer la réinitialisation"
        @close="closeResetPwdModal"
      >
        <p class="text-sm text-gray-500 mb-4">
          Êtes-vous sûr de vouloir réinitialiser le mot de passe de l'utilisateur
          {{ userToResetPwd.firstname }} {{ userToResetPwd.lastname }} ? Cette action est
          irréversible.
        </p>

        <div class="flex justify-end space-x-3">
          <button
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            @click="closeResetPwdModal"
          >
            Annuler
          </button>
          <button
            class="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700"
            @click="resetPassword(userToResetPwd.id)"
          >
            Réinitialiser
          </button>
        </div>
      </Popup>
    </div>
  </AdminLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import IconButton from '@/ui/IconButton.vue';
import { ROLE_LABELS } from '@unilim-edt/shared';
import { api, errorMessage } from '@/api/client';
import { needsAdminConfirmation } from '@/features/users/adminConfirmation';

// Utilisateur de l'API -> format affiché par cette page.
const toRow = (u) => ({
  id: u.id,
  username: u.username,
  acronym: u.acronym,
  firstname: u.firstName,
  lastname: u.lastName,
  email: u.email,
  role_id: u.role,
  is_admin: u.role == 'ADMIN',
  role: { name: ROLE_LABELS[u.role] },
  has_password: u.hasPassword,
});

// Formulaire de cette page -> corps attendu par l'API.
const toBody = (f) => ({
  username: f.username,
  acronym: f.acronym,
  firstName: f.firstname,
  lastName: f.lastname,
  email: f.email,
  role: f.role_id,
});

const users = ref([]);
const roles = ref([]);
const isModalOpen = ref(false);
const isDeleteModalOpen = ref(false);
const isResetPwdModalOpen = ref(false);
const isAdminConfirmOpen = ref(false);
const editingUser = ref(null);
const userToDelete = ref(null);
const userToResetPwd = ref(null);

const form = ref({
  username: '',
  acronym: '',
  firstname: '',
  lastname: '',
  email: '',
  role_id: '',
  is_admin: false,
});

// Charger les utilisateurs
const loadUsers = async () => {
  try {
    const response = await api.get('/users');
    users.value = response.data.map(toRow);
  } catch (error) {
    alert(
      `Erreur lors du chargement des utilisateurs : ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

// Charger les rôles
const loadRoles = async () => {
  try {
    const response = await api.get('/roles');
    roles.value = response.data.map((r) => ({ id: r.value, name: r.label }));
  } catch (error) {
    alert(
      `Erreur lors du chargement des rôles : ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

// Donne les roles pour le select (si c'est en mode modification, pas de role ADMIN)
const getRolesWithUser = (isEditing) => {
  if (isEditing) {
    return roles.value.filter((r) => r.id != 'ADMIN');
  }
  return roles.value;
};

// Ouvrir le modal de création
const openCreateModal = () => {
  editingUser.value = null;
  form.value = {
    username: '',
    acronym: '',
    firstname: '',
    lastname: '',
    email: '',
    role_id: '',
    is_admin: false,
  };
  isModalOpen.value = true;
};

// Ouvrir le modal de modification
const openEditModal = (user) => {
  editingUser.value = user;
  form.value = {
    username: user.username,
    acronym: user.acronym,
    firstname: user.firstname,
    lastname: user.lastname,
    email: user.email,
    role_id: user.role_id,
    is_admin: user.is_admin,
  };
  isModalOpen.value = true;
};

// Fermer le modal
const closeModal = () => {
  isModalOpen.value = false;
  editingUser.value = null;
  form.value = {
    username: '',
    acronym: '',
    firstname: '',
    lastname: '',
    email: '',
    role_id: '',
    is_admin: false,
  };
};

const formatSubmitError = (error) => errorMessage(error);

// Valider le formulaire : créer un administrateur demande d'abord une confirmation
const handleSubmit = async () => {
  if (needsAdminConfirmation(Boolean(editingUser.value), form.value.role_id)) {
    isAdminConfirmOpen.value = true;
    return;
  }
  await saveUser();
};

// Fermer la confirmation d'administrateur : le formulaire reste ouvert avec sa saisie
const closeAdminConfirm = () => {
  isAdminConfirmOpen.value = false;
};

// Confirmer la création d'un administrateur
const confirmAdminCreation = async () => {
  isAdminConfirmOpen.value = false;
  await saveUser();
};

// Enregistrer l'utilisateur (création ou modification)
const saveUser = async () => {
  try {
    if (editingUser.value) {
      await api.patch(`/users/${editingUser.value.id}`, toBody(form.value));
    } else {
      await api.post('/users', toBody(form.value));
    }
    await loadUsers();
    closeModal();
  } catch (error) {
    alert(formatSubmitError(error));
  }
};

// Confirmer la suppression
const confirmDelete = (user) => {
  userToDelete.value = user;
  isDeleteModalOpen.value = true;
};

// Fermer le modal de suppression
const closeDeleteModal = () => {
  isDeleteModalOpen.value = false;
  userToDelete.value = null;
};

// Supprimer un utilisateur
const deleteUser = async () => {
  try {
    await api.delete(`/users/${userToDelete.value.id}`);
    await loadUsers();
    closeDeleteModal();
  } catch (error) {
    alert(formatSubmitError(error));
  }
};

// Confirmer la suppression
const confirmResetPwd = (user) => {
  userToResetPwd.value = user;
  isResetPwdModalOpen.value = true;
};

// Fermer le modal de suppression
const closeResetPwdModal = () => {
  isResetPwdModalOpen.value = false;
  userToResetPwd.value = null;
};

// Réinitialiser le mot de passe
const resetPassword = async (userId) => {
  try {
    // Axe « Auth et utilisateurs » (l'API répond 501 pour l'instant).
    await api.post(`/users/${userId}/reset-password`);
    window.location.reload();
  } catch (error) {
    alert(errorMessage(error));
  }
};

// Classes pour les badges de rôle
const getRoleClass = (roleName) => {
  const classes = {
    Administrateur: 'bg-red-100 text-red-800',
    Responsable: 'bg-blue-100 text-blue-800',
    default: 'bg-gray-100 text-gray-800',
  };
  return classes[roleName] || classes.default;
};

onMounted(async () => {
  await loadUsers();
  await loadRoles();
});
</script>
