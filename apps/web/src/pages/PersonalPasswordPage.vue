<template>
  <AuthLayout
    title="Créez votre mot de passe personnel"
    subtitle="Pour plus de sécurité, veuillez créer votre mot de passe personnel"
  >
    <form class="flex flex-col gap-4" @submit.prevent="submit">
      <div class="flex flex-col gap-1">
        <label for="password" class="text-[13px] font-semibold text-ink"
          >Nouveau mot de passe</label
        >
        <input
          id="password"
          v-model="form.password"
          name="password"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="new-password"
          required
          placeholder="Nouveau mot de passe"
          :class="inputClass"
        />
      </div>
      <div class="flex flex-col gap-1">
        <label for="password_confirmation" class="text-[13px] font-semibold text-ink">
          Confirmez le mot de passe
        </label>
        <input
          id="password_confirmation"
          v-model="form.confirmation"
          name="password_confirmation"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="new-password"
          required
          placeholder="Confirmez le mot de passe"
          :class="inputClass"
        />
      </div>
      <label class="inline-flex items-center gap-2 text-sm text-ink">
        <input
          v-model="showPassword"
          type="checkbox"
          class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        Afficher les mots de passe
      </label>

      <div v-if="hasErrors" class="banner-error" role="alert">
        <p v-for="(error, index) in form.errors" :key="index">{{ error }}</p>
      </div>

      <button type="submit" class="btn btn-success h-10 w-full" :disabled="form.processing">
        {{ form.processing ? 'Enregistrement…' : 'Créer le mot de passe' }}
      </button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import AuthLayout from '@/features/auth/AuthLayout.vue';
import { useApiForm } from '@/composables/useApiForm';
import { useAuthStore } from '@/stores/authStore';

const router = useRouter();
const auth = useAuthStore();
const showPassword = ref(false);

const inputClass =
  'w-full rounded-ctl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40';

const form = useApiForm({
  password: '',
  confirmation: '',
});
const hasErrors = computed(() => Object.keys(form.errors).length > 0);

const submit = () => {
  void form.post('/auth/personal-password', {
    onSuccess: async () => {
      await auth.load();
      await router.push('/');
    },
  });
};
</script>
