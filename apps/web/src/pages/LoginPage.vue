<template>
  <AuthLayout title="Se connecter">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <div class="flex flex-col gap-1">
        <label for="username" class="text-[13px] font-semibold text-ink">Nom d'utilisateur</label>
        <input
          id="username"
          v-model="form.username"
          type="text"
          autocomplete="username"
          placeholder="Nom d'utilisateur"
          :class="[inputClass, { [invalidClass]: form.errors.username }]"
          :aria-invalid="!!form.errors.username"
          :aria-describedby="form.errors.username ? 'username-error' : undefined"
        />
        <p v-if="form.errors.username" id="username-error" class="text-xs text-red-700">
          {{ form.errors.username }}
        </p>
      </div>
      <div class="flex flex-col gap-1">
        <label for="password" class="text-[13px] font-semibold text-ink">Mot de passe</label>
        <div class="relative">
          <input
            id="password"
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            placeholder="Mot de passe"
            :class="[inputClass, 'pr-24', { [invalidClass]: form.errors.password }]"
            :aria-invalid="!!form.errors.password"
            :aria-describedby="form.errors.password ? 'password-error' : undefined"
          />
          <button
            type="button"
            class="btn btn-ghost btn-sm absolute right-1 top-1/2 -translate-y-1/2"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            {{ showPassword ? 'Masquer' : 'Afficher' }}
          </button>
        </div>
        <p v-if="form.errors.password" id="password-error" class="text-xs text-red-700">
          {{ form.errors.password }}
        </p>
      </div>
      <p v-if="form.errors._form" class="banner-error" role="alert">{{ form.errors._form }}</p>
      <button type="submit" class="btn btn-success h-10 w-full" :disabled="form.processing">
        {{ form.processing ? 'Connexion…' : 'Se connecter' }}
      </button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import AuthLayout from '@/features/auth/AuthLayout.vue';
import { useApiForm } from '@/composables/useApiForm';
import { useAuthStore } from '@/stores/authStore';

const router = useRouter();
const auth = useAuthStore();
const showPassword = ref(false);

const inputClass =
  'w-full rounded-ctl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40';
const invalidClass = 'border-red-600';

const form = useApiForm({
  username: '',
  password: '',
});

const submit = () => {
  void form.post('/auth/login', {
    onSuccess: async () => {
      // La session est posée : on relit qui est connecté avant de quitter la page.
      await auth.load();
      // Première connexion d'un compte ordinaire : il choisit son mot de passe d'abord.
      await router.push(auth.mustChoosePassword ? '/create-personal-password' : '/');
    },
  });
};
</script>
