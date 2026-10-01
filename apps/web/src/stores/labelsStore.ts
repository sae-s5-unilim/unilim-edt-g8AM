import { defineStore } from 'pinia';
import type { Label as ApiLabel } from '@unilim-edt/shared';
import { api } from '@/api/client';

export interface Label {
  id: number;
  original_name: string;
  name: string | null;
}

/** Libellés critiques inlinés pour affichage immédiat sans blocage de rendu */
const INLINED_DEFAULT_LABELS: Label[] = [
  { id: 1, original_name: 'Promotion', name: null },
  { id: 2, original_name: 'Groupe', name: null },
  { id: 3, original_name: 'Sous-groupe', name: null },
  { id: 4, original_name: 'Enseignant', name: null },
  { id: 5, original_name: 'Enseignement', name: null },
  { id: 6, original_name: 'Salle', name: null },
];

const STORAGE_KEY = 'edt_inlined_labels';
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

function getInitialLabels(): Label[] {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored) as Label[];
      }
    } catch {
      // Ignorer
    }
  }
  return [...INLINED_DEFAULT_LABELS];
}

let inFlightFetch: Promise<void> | null = null;
let lastFetchedAt = 0;

export const useLabelsStore = defineStore('labels', {
  state: () => ({
    labels: getInitialLabels(),
    isLoaded: false,
  }),
  getters: {
    getLabel: (state) => (originalName: string) => {
      const label = state.labels.find((l) => l.original_name === originalName);
      return label?.name || label?.original_name || originalName;
    },
  },
  actions: {
    async fetchLabels(force = false): Promise<void> {
      const now = Date.now();
      // Si déjà en cache mémoire et valide, ne pas recharger
      if (!force && this.isLoaded && now - lastFetchedAt < CACHE_TTL) {
        return;
      }

      if (inFlightFetch && !force) {
        return inFlightFetch;
      }

      inFlightFetch = (async () => {
        try {
          const response = await api.get<ApiLabel[]>('/labels', {
            cache: force ? { forceRefresh: true } : undefined,
          });
          this.labels = response.data.map((l) => ({
            id: l.id,
            original_name: l.originalName,
            name: l.customName,
          }));
          this.isLoaded = true;
          lastFetchedAt = Date.now();

          if (typeof window !== 'undefined' && window.localStorage) {
            try {
              window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.labels));
            } catch {
              // Ignorer
            }
          }
        } catch (error) {
          console.error('Erreur lors de la récupération des labels:', error);
        } finally {
          inFlightFetch = null;
        }
      })();

      return inFlightFetch;
    },
  },
});
