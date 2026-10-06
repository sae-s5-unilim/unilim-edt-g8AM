import type { AuthenticatedUser } from '@unilim-edt/shared';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { api, apiCache } from '@/api/client';

/**
 * Utilisateur connecté, chargé au démarrage (`GET /api/auth/me`).
 *
 * La session vit dans un cookie déposé par l'API : le front n'a rien à conserver lui-même, il
 * demande simplement qui est connecté.
 */
export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthenticatedUser | null>(null);
  const isInitialized = ref(false);
  let inFlightLoad: Promise<void> | null = null;

  const isAdmin = computed(() => user.value?.role === 'ADMIN');
  /** Rôles « Consultation » et « Responsable » : lecture seule du calendrier et de l'EDT. */
  const isReaderOrExtended = computed(
    () => user.value?.role === 'VIEWER' || user.value?.role === 'SUPERVISOR',
  );
  /** Tant que c'est vrai, la personne doit choisir son mot de passe avant toute autre chose. */
  const mustChoosePassword = computed(() => user.value?.mustChoosePassword === true);

  async function load(): Promise<void> {
    if (inFlightLoad) {
      return inFlightLoad;
    }
    inFlightLoad = (async () => {
      try {
        user.value = (await api.get<AuthenticatedUser>('/auth/me', { cache: false })).data;
      } catch {
        user.value = null;
      } finally {
        isInitialized.value = true;
        inFlightLoad = null;
      }
    })();
    return inFlightLoad;
  }

  async function logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } finally {
      user.value = null;
      isInitialized.value = true;
      apiCache.clear();
    }
  }

  return { user, isInitialized, isAdmin, isReaderOrExtended, mustChoosePassword, load, logout };
});
