<template>
  <AdminLayout>
    <!-- La page tient dans la hauteur de l'écran : seul le tableau défile, comme sur Groupes. -->
    <div class="flex flex-col gap-4 py-2 h-full min-h-0">
      <div class="page-head flex-shrink-0">
        <h1 class="page-title">Gestion des utilisateurs</h1>
        <button type="button" class="btn btn-primary" @click="openCreateModal">
          <Icon name="UserPlus" :size="16" />
          Ajouter un utilisateur
        </button>
      </div>

      <!-- Filtres (maquette) : ne changent que l'affichage, la liste vient toujours de l'API -->
      <div class="flex flex-wrap items-center gap-2 flex-shrink-0">
        <input
          v-model="query"
          type="search"
          placeholder="Rechercher (nom, identifiant, e-mail)…"
          aria-label="Rechercher un utilisateur"
          :class="[inputClass, 'w-full sm:w-72']"
        />
        <select v-model="roleFilter" aria-label="Rôle" :class="[inputClass, 'w-full sm:w-48']">
          <option value="">Tous les rôles</option>
          <option v-for="role in roles" :key="role.id" :value="role.id">{{ role.name }}</option>
        </select>
        <button
          type="button"
          :aria-pressed="onlyWithoutPassword"
          :class="[
            'btn btn-sm',
            onlyWithoutPassword ? 'bg-amber-100 border-amber-400 text-amber-900' : '',
          ]"
          @click="onlyWithoutPassword = !onlyWithoutPassword"
        >
          Sans mot de passe ({{ withoutPasswordCount }})
        </button>
      </div>

      <!-- Table des utilisateurs : l'en-tête reste visible au défilement, comme sur Service.
           min-h-0 + max-h-none : elle prend la hauteur restante au lieu des 75vh de .table-scroll. -->
      <div class="table-scroll card w-full min-h-0 max-h-none">
        <table class="min-w-full divide-y divide-slate-200 text-sm" aria-label="Utilisateurs">
          <thead class="table-head">
            <tr>
              <th
                v-for="column in sortableColumns"
                :key="column.key"
                scope="col"
                :aria-sort="ariaSort(column.key)"
                class="px-4 py-3 text-left"
              >
                <SortableHeader
                  :label="column.label"
                  :direction="sortKey === column.key ? sortDirection : null"
                  @click="toggleSort(column.key)"
                />
              </th>
              <th
                scope="col"
                class="px-4 py-3 text-left text-xs font-semibold text-ink-muted uppercase tracking-wider"
              >
                Rôle
              </th>
              <th
                scope="col"
                class="px-4 py-3 text-left text-xs font-semibold text-ink-muted uppercase tracking-wider"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-slate-100">
            <tr v-if="visibleUsers.length === 0">
              <td colspan="6" class="px-4 py-6 text-center text-ink-muted">
                Aucun utilisateur ne correspond.
              </td>
            </tr>
            <tr
              v-for="user in visibleUsers"
              :key="user.id"
              :class="{ 'bg-amber-50/60': !user.has_password }"
            >
              <td class="px-4 py-3 whitespace-nowrap">
                <span class="font-semibold text-ink">{{ user.username }}</span>
                <span
                  v-if="!user.has_password"
                  class="ml-2 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900"
                  >Mot de passe à définir</span
                >
              </td>
              <td class="px-4 py-3 whitespace-nowrap">
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800"
                >
                  {{ user.acronym }}
                </span>
              </td>
              <td class="px-4 py-3 whitespace-nowrap">{{ user.firstname }} {{ user.lastname }}</td>
              <td class="px-4 py-3 whitespace-nowrap">
                {{ user.email }}
              </td>
              <td class="px-4 py-3 whitespace-nowrap">
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                  :class="getRoleClass(user.role.name)"
                >
                  {{ user.role.name }}
                </span>
              </td>
              <td class="px-4 py-3 whitespace-nowrap">
                <div class="flex gap-1.5">
                  <IconButton
                    icon-class="Pencil"
                    :bg-color="themeColors.edit.DEFAULT"
                    small
                    :title="`Modifier ${user.username}`"
                    :aria-label="`Modifier ${user.username}`"
                    @click="openEditModal(user)"
                  />
                  <IconButton
                    icon-class="Lock"
                    :bg-color="user.has_password ? '#dbeafe' : '#fde68a'"
                    :disabled="user.is_admin"
                    small
                    :title="`Mot de passe de ${user.username}`"
                    :aria-label="`Mot de passe de ${user.username}`"
                    @click="confirmResetPwd(user)"
                  />
                  <IconButton
                    icon-class="BookOpen"
                    bg-color="#dcfce7"
                    small
                    :title="`Affectations aux enseignements`"
                    :aria-label="`Affectations aux enseignements de ${user.username}`"
                    @click="$router.push('/configurations/enseignements')"
                  />
                  <IconButton
                    icon-class="Trash2"
                    bg-color="#fde8e8"
                    :icon-color="themeColors.danger.DEFAULT"
                    small
                    :title="`Supprimer ${user.username}`"
                    :aria-label="`Supprimer ${user.username}`"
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
            <label for="user-firstname" class="block text-[13px] font-semibold text-ink"
              >Prénom</label
            >
            <input
              id="user-firstname"
              v-model="form.firstname"
              type="text"
              required
              class="mt-1 block w-full rounded-ctl border-slate-300 text-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label for="user-lastname" class="block text-[13px] font-semibold text-ink">Nom</label>
            <input
              id="user-lastname"
              v-model="form.lastname"
              type="text"
              required
              class="mt-1 block w-full rounded-ctl border-slate-300 text-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <!-- À la création : masqué jusqu'à ce que prénom et nom soient remplis, puis prérempli (modifiable) -->
          <div v-if="showAcronym">
            <label for="user-acronym" class="block text-[13px] font-semibold text-ink"
              >Acronyme (2 à 3 caractères)</label
            >
            <input
              id="user-acronym"
              v-model="form.acronym"
              type="text"
              required
              minlength="2"
              maxlength="3"
              class="mt-1 block w-full rounded-ctl border-slate-300 text-sm focus:border-indigo-500 focus:ring-indigo-500"
              :aria-invalid="acronymOwner !== null"
              aria-describedby="user-acronym-error"
              @input="acronymEdited = true"
            />
            <p
              v-if="acronymOwner"
              id="user-acronym-error"
              role="alert"
              class="mt-1 text-sm text-red-700"
            >
              Cet acronyme est déjà pris par {{ acronymOwner.firstname }}
              {{ acronymOwner.lastname }}.
            </p>
          </div>

          <div>
            <label for="user-email" class="block text-[13px] font-semibold text-ink">Email</label>
            <input
              id="user-email"
              v-model="form.email"
              type="email"
              required
              class="mt-1 block w-full rounded-ctl border-slate-300 text-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <div v-if="!form.is_admin">
            <label for="user-role" class="block text-[13px] font-semibold text-ink">Rôle</label>
            <select
              id="user-role"
              v-model="form.role_id"
              required
              class="mt-1 block w-full rounded-ctl border-slate-300 text-sm focus:border-indigo-500 focus:ring-indigo-500"
            >
              <option v-for="role in getRolesWithUser(editingUser)" :key="role.id" :value="role.id">
                {{ role.name }}
              </option>
            </select>
          </div>

          <div>
            <label for="user-username" class="block text-[13px] font-semibold text-ink"
              >Nom d'utilisateur</label
            >
            <input
              id="user-username"
              v-model="form.username"
              type="text"
              required
              class="mt-1 block w-full rounded-ctl border-slate-300 text-sm focus:border-indigo-500 focus:ring-indigo-500"
              @input="usernameEdited = true"
            />
          </div>

          <!-- Réservée aux enseignants (fiche enseignant) : la génération ne vise que les cochés -->
          <label v-if="editingUser?.is_teacher" class="flex items-center gap-2 text-sm text-ink">
            <input
              v-model="form.wants_same_room"
              type="checkbox"
              name="wants_same_room"
              class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Souhaite rester dans la même salle entre deux cours
          </label>

          <div class="mt-6 flex flex-wrap justify-end gap-2">
            <button type="button" class="btn" @click="closeModal">Annuler</button>
            <button type="submit" class="btn btn-primary" :disabled="acronymOwner !== null">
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
        <p class="text-sm text-ink-muted mb-4">
          Un administrateur peut tout modifier dans l'application, y compris les utilisateurs et
          leurs droits. Êtes-vous sûr de vouloir créer
          {{ form.firstname }} {{ form.lastname }} comme administrateur ?
        </p>

        <div class="flex flex-wrap justify-end gap-2">
          <button class="btn" @click="closeAdminConfirm">Annuler</button>
          <button class="btn btn-danger" @click="confirmAdminCreation">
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
        <p class="text-sm text-ink-muted mb-4">
          Êtes-vous sûr de vouloir supprimer cet utilisateur ? Cette action est irréversible.
        </p>

        <div class="flex flex-wrap justify-end gap-2">
          <button class="btn" @click="closeDeleteModal">Annuler</button>
          <button class="btn btn-danger" @click="deleteUser">Supprimer</button>
        </div>
      </Popup>

      <!-- Modal de confirmation de suppression -->
      <Popup
        v-if="isResetPwdModalOpen && userToResetPwd"
        :show="true"
        title="Confirmer la réinitialisation"
        @close="closeResetPwdModal"
      >
        <p class="text-sm text-ink-muted mb-4">
          Êtes-vous sûr de vouloir réinitialiser le mot de passe de l'utilisateur
          {{ userToResetPwd.firstname }} {{ userToResetPwd.lastname }} ? Cette action est
          irréversible.
        </p>

        <div class="flex flex-wrap justify-end gap-2">
          <button class="btn" @click="closeResetPwdModal">Annuler</button>
          <button class="btn btn-danger" @click="resetPassword(userToResetPwd.id)">
            Réinitialiser
          </button>
        </div>
      </Popup>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import IconButton from '@/ui/IconButton.vue';
import Icon from '@/ui/Icon.vue';
import { themeColors } from '@/css/theme';
import SortableHeader from '@/features/users/SortableHeader.vue';
import {
  filterUsers,
  sortUsers,
  type SortDirection,
  type UserSortKey,
} from '@/features/users/userFilters';
import { ROLE_LABELS, suggestAcronym, type Role, type User } from '@unilim-edt/shared';
import { usePendingTeacherStore } from '@/stores/pendingTeacherStore';
import { api, errorMessage } from '@/api/client';
import { findAcronymOwner } from '@/features/users/acronymOwner';
import { needsAdminConfirmation } from '@/features/users/adminConfirmation';
import type { UserRow } from '@/features/users/userFilters';

/** Ligne affichée par cette page. */
interface UserView extends UserRow {
  id: number;
  role_id: Role;
  is_admin: boolean;
  role: { name: string };
  /** Souhaite rester dans la même salle entre deux cours. */
  wants_same_room: boolean;
  /** A une fiche enseignant : la case « même salle » ne s'affiche que pour lui. */
  is_teacher: boolean;
}

/** Saisie du formulaire d'ajout ou de modification. */
interface UserForm {
  username: string;
  acronym: string;
  firstname: string;
  lastname: string;
  email: string;
  role_id: Role | '';
  is_admin: boolean;
  wants_same_room: boolean;
}

/** Rôle proposé dans la liste, tel que le renvoie `GET /roles`. */
interface RoleOption {
  id: Role;
  name: string;
}

// Utilisateur de l'API -> format affiché par cette page.
const toRow = (u: User): UserView => ({
  id: u.id,
  username: u.username,
  acronym: u.acronym,
  firstname: u.firstName,
  lastname: u.lastName,
  email: u.email,
  role_id: u.role,
  is_admin: u.role === 'ADMIN',
  role: { name: ROLE_LABELS[u.role] },
  has_password: u.hasPassword,
  wants_same_room: u.wantsSameRoom,
  is_teacher: u.isTeacher,
});

// Formulaire de cette page -> corps attendu par l'API.
const toBody = (f: UserForm) => ({
  username: f.username,
  acronym: f.acronym,
  firstName: f.firstname,
  lastName: f.lastname,
  email: f.email,
  role: f.role_id,
  wantsSameRoom: f.wants_same_room,
});

const users = ref<UserView[]>([]);

// Filtres de l'écran (maquette).
const query = ref('');
const roleFilter = ref('');
const onlyWithoutPassword = ref(false);

// Tri par colonne (affichage seulement) : aucun tri au départ, l'ordre de l'API est conservé.
const sortableColumns: { key: UserSortKey; label: string }[] = [
  { key: 'username', label: "Nom d'utilisateur" },
  { key: 'acronym', label: 'Acronyme' },
  { key: 'name', label: 'Nom' },
  { key: 'email', label: 'Email' },
];
const sortKey = ref<UserSortKey | null>(null);
const sortDirection = ref<SortDirection>('asc');
// Autre colonne : tri croissant ; même colonne : on inverse le sens.
const toggleSort = (key: UserSortKey) => {
  if (sortKey.value === key) {
    sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortDirection.value = 'asc';
  }
};
const ariaSort = (key: UserSortKey): 'none' | 'ascending' | 'descending' => {
  if (sortKey.value !== key) return 'none';
  return sortDirection.value === 'asc' ? 'ascending' : 'descending';
};

const visibleUsers = computed(() => {
  const filtered = filterUsers(users.value, {
    query: query.value,
    role: roleFilter.value,
    withoutPassword: onlyWithoutPassword.value,
  });
  return sortKey.value ? sortUsers(filtered, sortKey.value, sortDirection.value) : filtered;
});
const withoutPasswordCount = computed(() => users.value.filter((u) => !u.has_password).length);
const inputClass =
  'rounded-ctl border-slate-300 text-sm focus:border-indigo-500 focus:ring-indigo-500';
const roles = ref<RoleOption[]>([]);
const isModalOpen = ref(false);
const isDeleteModalOpen = ref(false);
const isResetPwdModalOpen = ref(false);
const isAdminConfirmOpen = ref(false);
const editingUser = ref<UserView | null>(null);
const userToDelete = ref<UserView | null>(null);
const userToResetPwd = ref<UserView | null>(null);

const form = ref<UserForm>({
  username: '',
  acronym: '',
  firstname: '',
  lastname: '',
  email: '',
  role_id: '',
  is_admin: false,
  wants_same_room: false,
});

// Acronyme proposé à la création : prénom + nom, sans doublon avec ceux qui existent.
// Dès que l'utilisateur le modifie à la main, on ne le réécrit plus.
const acronymEdited = ref(false);
const showAcronym = computed(
  () =>
    Boolean(editingUser.value) ||
    Boolean(form.value.firstname.trim() && form.value.lastname.trim()),
);
watch(
  () => [form.value.firstname, form.value.lastname],
  ([firstname, lastname]) => {
    if (editingUser.value || acronymEdited.value) return;
    const taken = users.value.map((u) => u.acronym);
    form.value.acronym = suggestAcronym(firstname, lastname, taken) ?? '';
  },
);

/** Autre utilisateur qui a déjà l'acronyme saisi. */
const acronymOwner = computed(() =>
  findAcronymOwner(users.value, form.value.acronym, editingUser.value?.id),
);

// Nom d'utilisateur proposé à la création : l'acronyme en minuscules, comme les comptes existants.
// Il suit l'acronyme tant qu'il n'a pas été modifié à la main.
const usernameEdited = ref(false);
watch(
  () => form.value.acronym,
  (acronym) => {
    if (editingUser.value || usernameEdited.value) return;
    form.value.username = acronym.trim().toLowerCase();
  },
);

// Charger les utilisateurs
const loadUsers = async () => {
  try {
    const response = await api.get<User[]>('/users');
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
    const response = await api.get<{ value: Role; label: string }[]>('/roles');
    roles.value = response.data.map((r) => ({ id: r.value, name: r.label }));
  } catch (error) {
    alert(
      `Erreur lors du chargement des rôles : ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

// Donne les roles pour le select (si c'est en mode modification, pas de role ADMIN)
const getRolesWithUser = (isEditing: UserView | null): RoleOption[] => {
  if (isEditing) {
    return roles.value.filter((r) => r.id !== 'ADMIN');
  }
  return roles.value;
};

// Ouvrir le modal de création
const openCreateModal = () => {
  editingUser.value = null;
  acronymEdited.value = false;
  usernameEdited.value = false;
  form.value = {
    username: '',
    acronym: '',
    firstname: '',
    lastname: '',
    email: '',
    role_id: '',
    is_admin: false,
    wants_same_room: false,
  };
  isModalOpen.value = true;
};

// Ouvrir le modal de modification
const openEditModal = (user: UserView) => {
  editingUser.value = user;
  acronymEdited.value = false;
  form.value = {
    username: user.username,
    acronym: user.acronym,
    firstname: user.firstname,
    lastname: user.lastname,
    email: user.email,
    role_id: user.role_id,
    is_admin: user.is_admin,
    wants_same_room: user.wants_same_room,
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
    wants_same_room: false,
  };
};

const formatSubmitError = (error: unknown) => errorMessage(error);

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

const pendingTeacherStore = usePendingTeacherStore();

// Enregistrer l'utilisateur (création ou modification)
const saveUser = async () => {
  try {
    if (editingUser.value) {
      await api.patch(`/users/${editingUser.value.id}`, toBody(form.value));
    } else {
      const { data: createdUser } = await api.post<User>('/users', toBody(form.value));
      pendingTeacherStore.enqueuePendingUser({
        id: createdUser.id,
        username: createdUser.username,
        firstname: createdUser.firstName,
        lastname: createdUser.lastName,
        acronym: createdUser.acronym,
      });
    }
    await loadUsers();
    closeModal();
  } catch (error) {
    alert(formatSubmitError(error));
  }
};

// Confirmer la suppression
const confirmDelete = (user: UserView) => {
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
  if (!userToDelete.value) return;
  try {
    await api.delete(`/users/${userToDelete.value.id}`);
    await loadUsers();
    closeDeleteModal();
  } catch (error) {
    alert(formatSubmitError(error));
  }
};

// Confirmer la suppression
const confirmResetPwd = (user: UserView) => {
  userToResetPwd.value = user;
  isResetPwdModalOpen.value = true;
};

// Fermer le modal de suppression
const closeResetPwdModal = () => {
  isResetPwdModalOpen.value = false;
  userToResetPwd.value = null;
};

// Réinitialiser le mot de passe
const resetPassword = async (userId: number) => {
  try {
    await api.post(`/users/${userId}/reset-password`);
    closeResetPwdModal();
    await loadUsers();
  } catch (error) {
    alert(errorMessage(error));
  }
};

// Classes pour les badges de rôle
const getRoleClass = (roleName: string): string => {
  const classes: Record<string, string> = {
    Administrateur: 'bg-red-100 text-red-800',
    Responsable: 'bg-blue-100 text-blue-800',
    default: 'bg-gray-100 text-gray-800',
  };
  return classes[roleName] ?? classes.default;
};

onMounted(async () => {
  await loadUsers();
  await loadRoles();
});
</script>
