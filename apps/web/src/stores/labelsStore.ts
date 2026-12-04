import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { Label as ApiLabel } from '@unilim-edt/shared';
import { api } from '@/api/client';

export interface Label {
  id: number;
  original_name: string;
  name: string | null;
}

const INLINED_DEFAULT_LABELS: Label[] = [
  { id: 1, original_name: 'Enseignants', name: null },
  { id: 2, original_name: 'Enseignements', name: null },
  { id: 3, original_name: 'Mode Enseignants', name: null },
  { id: 4, original_name: 'Mode Enseignements', name: null },
  { id: 5, original_name: 'Groupes', name: null },
  { id: 6, original_name: 'Calendrier Prévisionnel', name: null },
  { id: 7, original_name: 'Calendrier Prévisionnels', name: null },
  { id: 8, original_name: 'Enseignants/Enseignements/Salles', name: null },
  { id: 9, original_name: 'Mode Édition', name: null },
  { id: 10, original_name: 'SAE', name: null },
  { id: 11, original_name: 'CM', name: null },
  { id: 12, original_name: 'TD', name: null },
  { id: 13, original_name: 'TP', name: null },
  { id: 14, original_name: 'M3C', name: null },
  { id: 15, original_name: 'Initiale', name: null },
  { id: 16, original_name: 'Continue', name: null },
  { id: 17, original_name: 'Promotion', name: null },
  { id: 18, original_name: 'Groupe', name: null },
  { id: 19, original_name: 'Demi-groupe', name: null },
  { id: 20, original_name: 'EDT', name: null },
  { id: 21, original_name: 'Service', name: null },
  { id: 22, original_name: 'Configurations', name: null },
  { id: 23, original_name: 'Déconnexion', name: null },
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

export const useLabelsStore = defineStore('labels', () => {
  const labels = ref<Label[]>(getInitialLabels());
  const isLoaded = ref(false);

  let inFlightFetch: Promise<void> | null = null;
  let lastFetchedAt = 0;

  const getLabel = (originalName: string) => {
    const label = labels.value.find((l) => l.original_name === originalName);
    return label?.name || label?.original_name || originalName;
  };

  const fetchLabels = async (force = false): Promise<void> => {
    const now = Date.now();
    if (!force && isLoaded.value && now - lastFetchedAt < CACHE_TTL) {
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
        labels.value = response.data.map((l) => ({
          id: l.id,
          original_name: l.originalName,
          name: l.customName,
        }));
        isLoaded.value = true;
        lastFetchedAt = Date.now();

        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(labels.value));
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
  };

  return { labels, isLoaded, getLabel, fetchLabels };
});
