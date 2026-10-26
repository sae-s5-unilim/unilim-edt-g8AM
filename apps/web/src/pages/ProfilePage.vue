<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import MainLayout from '@/layouts/MainLayout.vue';
import { useApiForm } from '@/composables/useApiForm';
import { useAuthStore } from '@/stores/authStore';

/**
 * Profil (maquette, #404) : carte du compte à gauche, changement de mot de passe à droite. Les
 * règles du mot de passe restent celles de l'API ; la page n'ajoute que des aides à la saisie
 * (affichage des mots de passe, verrouillage majuscules, concordance des deux saisies).
 */
const auth = useAuthStore();
const router = useRouter();
const success = ref(false);
const showPasswords = ref(false);
const capsLock = ref(false);

const form = useApiForm({
  currentPassword: '',
  password: '',
  confirmation: '',
});

const ROLE_LABELS = { ADMIN: 'Administrateur', SUPERVISOR: 'Responsable', VIEWER: 'Consultation' };
const roleLabel = computed(() => (auth.user ? ROLE_LABELS[auth.user.role] : ''));
const initials = computed(() =>
  `${auth.user?.firstName[0] ?? ''}${auth.user?.lastName[0] ?? ''}`.toUpperCase(),
);

/** Concordance des deux saisies, annoncée sans attendre l'envoi. */
const match = computed<'' | 'yes' | 'no'>(() =>
  form.confirmation === '' ? '' : form.confirmation === form.password ? 'yes' : 'no',
);

const inputClass =
  'w-full rounded-ctl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-60';
const fieldError = (field: 'currentPassword' | 'password' | 'confirmation'): string | undefined =>
  form.errors[field];

const onKey = (event: KeyboardEvent): void => {
  capsLock.value = event.getModifierState?.('CapsLock') ?? false;
};

const submit = () => {
  success.value = false;
  void form.post('/auth/change-password', {
    onSuccess: () => {
      reset();
      success.value = true;
    },
  });
};

/** Vide la saisie et les messages, sans rien envoyer. */
function reset(): void {
  form.currentPassword = '';
  form.password = '';
  form.confirmation = '';
  form.errors = {};
}

async function logout(): Promise<void> {
  await auth.logout();
  await router.push('/login');
}
</script>

<template>
  <MainLayout>
    <div class="flex flex-col gap-4 py-2">
      <div class="page-head">
        <h1 class="page-title">Mon profil</h1>
      </div>

      <div class="grid max-w-[1040px] items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside class="card flex flex-col gap-4 p-6" aria-label="Mon compte">
          <div class="flex items-center gap-3">
            <div
              class="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-brand-tint text-base font-bold text-brand-ink"
              aria-hidden="true"
            >
              {{ initials }}
            </div>
            <div class="min-w-0">
              <h2 class="truncate text-lg font-bold text-ink">
                {{ auth.user?.firstName }} {{ auth.user?.lastName }}
              </h2>
              <p class="truncate text-sm text-ink-muted">{{ auth.user?.username }}</p>
            </div>
          </div>
          <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt class="text-ink-muted">Rôle</dt>
            <dd class="font-semibold text-ink">{{ roleLabel }}</dd>
            <dt class="text-ink-muted">Acronyme</dt>
            <dd class="font-semibold text-ink">{{ auth.user?.acronym }}</dd>
            <dt class="text-ink-muted">E-mail</dt>
            <dd class="truncate font-semibold text-ink" :title="auth.user?.email">
              {{ auth.user?.email }}
            </dd>
          </dl>
          <button type="button" class="btn self-start" @click="logout">Se déconnecter</button>
        </aside>

        <section class="card flex flex-col gap-4 p-6" aria-labelledby="pf-title">
          <div>
            <h2 id="pf-title" class="text-lg font-bold text-ink">Changer le mot de passe</h2>
            <p class="mt-1 text-sm text-ink-muted">
              Saisissez votre mot de passe actuel, puis le nouveau deux fois.
            </p>
          </div>
          <form class="flex max-w-md flex-col gap-4" @submit.prevent="submit">
            <div class="flex flex-col gap-1">
              <label for="pf-current" class="text-[13px] font-semibold text-ink"
                >Mot de passe actuel</label
              >
              <input
                id="pf-current"
                v-model="form.currentPassword"
                :type="showPasswords ? 'text' : 'password'"
                autocomplete="current-password"
                required
                :disabled="form.processing"
                :class="[inputClass, { 'border-red-600': fieldError('currentPassword') }]"
                :aria-invalid="!!fieldError('currentPassword')"
                :aria-describedby="fieldError('currentPassword') ? 'pf-current-error' : undefined"
                @keydown="onKey"
                @keyup="onKey"
              />
              <p
                v-if="fieldError('currentPassword')"
                id="pf-current-error"
                class="text-xs text-red-700"
              >
                {{ fieldError('currentPassword') }}
              </p>
            </div>
            <div class="flex flex-col gap-1">
              <label for="pf-new" class="text-[13px] font-semibold text-ink"
                >Nouveau mot de passe</label
              >
              <input
                id="pf-new"
                v-model="form.password"
                :type="showPasswords ? 'text' : 'password'"
                autocomplete="new-password"
                required
                :disabled="form.processing"
                :class="[inputClass, { 'border-red-600': fieldError('password') }]"
                :aria-invalid="!!fieldError('password')"
                :aria-describedby="fieldError('password') ? 'pf-new-error' : undefined"
                @keydown="onKey"
                @keyup="onKey"
              />
              <p v-if="fieldError('password')" id="pf-new-error" class="text-xs text-red-700">
                {{ fieldError('password') }}
              </p>
            </div>
            <div class="flex flex-col gap-1">
              <label for="pf-confirm" class="text-[13px] font-semibold text-ink"
                >Confirmer le nouveau mot de passe</label
              >
              <input
                id="pf-confirm"
                v-model="form.confirmation"
                :type="showPasswords ? 'text' : 'password'"
                autocomplete="new-password"
                required
                :disabled="form.processing"
                :class="[inputClass, { 'border-red-600': fieldError('confirmation') }]"
                :aria-invalid="!!fieldError('confirmation')"
                :aria-describedby="fieldError('confirmation') ? 'pf-confirm-error' : undefined"
                @keydown="onKey"
                @keyup="onKey"
              />
              <p
                v-if="fieldError('confirmation')"
                id="pf-confirm-error"
                class="text-xs text-red-700"
              >
                {{ fieldError('confirmation') }}
              </p>
            </div>

            <div class="flex min-h-[22px] flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <label class="inline-flex items-center gap-2 text-ink">
                <input
                  v-model="showPasswords"
                  type="checkbox"
                  class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Afficher les mots de passe
              </label>
              <span v-if="capsLock" class="text-xs font-semibold text-amber-800">
                Verrouillage majuscules activé
              </span>
              <span
                aria-live="polite"
                :class="[
                  'text-xs font-semibold',
                  match === 'yes' ? 'text-green-700' : 'text-ink-muted',
                ]"
              >
                {{
                  match === 'yes'
                    ? 'Les mots de passe correspondent'
                    : match === 'no'
                      ? 'Les deux mots de passe sont différents'
                      : ''
                }}
              </span>
            </div>

            <p v-if="form.errors._form" class="banner-error" role="alert">
              {{ form.errors._form }}
            </p>
            <p
              v-if="success"
              class="rounded-ctl border border-green-200 bg-green-50 px-3.5 py-3 text-sm font-semibold text-green-800"
              role="status"
            >
              Mot de passe enregistré avec succès !
            </p>

            <div class="flex flex-wrap gap-2">
              <button type="submit" class="btn btn-primary" :disabled="form.processing">
                {{ form.processing ? 'Enregistrement…' : 'Enregistrer' }}
              </button>
              <button
                type="button"
                class="btn btn-ghost"
                :disabled="form.processing"
                @click="reset"
              >
                Annuler
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  </MainLayout>
</template>
