import type { User } from '@unilim-edt/shared';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { api } from '@/api/client';

/**
 * Utilisateur connecté, chargé une fois au démarrage (`GET /api/auth/me`).
 * Avec l'authentification bouchonnée, c'est celui de `DEV_USER` côté API.
 */
export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);

  const isAdmin = computed(() => user.value?.role === 'ADMIN');
  /** Rôles « Consultation » et « Responsable » : lecture seule du calendrier et de l'EDT. */
  const isReaderOrExtended = computed(
    () => user.value?.role === 'VIEWER' || user.value?.role === 'SUPERVISOR',
  );

  async function load(): Promise<void> {
    try {
      user.value = (await api.get<User>('/auth/me')).data;
    } catch {
      user.value = null;
    }
  }

  return { user, isAdmin, isReaderOrExtended, load };
});
