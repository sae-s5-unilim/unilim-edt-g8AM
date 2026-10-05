<script setup lang="ts">
import { ref } from 'vue';
import MainLayout from '@/layouts/MainLayout.vue';
import { useApiForm } from '@/composables/useApiForm';
import { useAuthStore } from '@/stores/authStore';

const auth = useAuthStore();
const success = ref(false);

const form = useApiForm({
  currentPassword: '',
  password: '',
  confirmation: '',
});

const submit = () => {
  success.value = false;
  void form.post('/auth/change-password', {
    onSuccess: () => {
      form.currentPassword = '';
      form.password = '';
      form.confirmation = '';
      success.value = true;
    },
  });
};
</script>

<template>
  <MainLayout>
    <div class="max-w-2xl rounded-xl bg-white p-8 shadow-sm">
      <h1 class="mb-2 text-2xl font-bold">Mon profil</h1>
      <p class="mb-8 text-gray-500">
        {{ auth.user?.firstName }} {{ auth.user?.lastName }} · {{ auth.user?.username }}
      </p>

      <h2 class="mb-4 text-lg font-semibold">Changer le mot de passe</h2>
      <form class="flex max-w-md flex-col gap-4" @submit.prevent="submit">
        <label class="flex flex-col gap-1">
          <span>Mot de passe actuel</span>
          <input
            v-model="form.currentPassword"
            type="password"
            autocomplete="current-password"
            required
            class="rounded border p-2"
          />
        </label>
        <label class="flex flex-col gap-1">
          <span>Nouveau mot de passe</span>
          <input
            v-model="form.password"
            type="password"
            autocomplete="new-password"
            required
            class="rounded border p-2"
          />
        </label>
        <label class="flex flex-col gap-1">
          <span>Confirmer le nouveau mot de passe</span>
          <input
            v-model="form.confirmation"
            type="password"
            autocomplete="new-password"
            required
            class="rounded border p-2"
          />
        </label>

        <p v-if="form.errors._form" class="text-sm text-red-600" role="alert">
          {{ form.errors._form }}
        </p>
        <p v-if="form.errors.currentPassword" class="text-sm text-red-600" role="alert">
          {{ form.errors.currentPassword }}
        </p>
        <p v-if="form.errors.password" class="text-sm text-red-600" role="alert">
          {{ form.errors.password }}
        </p>
        <p v-if="form.errors.confirmation" class="text-sm text-red-600">
          {{ form.errors.confirmation }}
        </p>
        <p v-if="form.processing" class="text-sm text-gray-500" role="status">
          Enregistrement en cours...
        </p>
        <p v-if="success" class="text-sm text-green-600" role="status">
          Mot de passe enregistré avec succès !
        </p>

        <button
          type="submit"
          class="rounded bg-red-500 px-4 py-2 font-semibold text-white hover:bg-red-600 disabled:opacity-50"
          :disabled="form.processing"
        >
          Enregistrer
        </button>
      </form>
    </div>
  </MainLayout>
</template>
