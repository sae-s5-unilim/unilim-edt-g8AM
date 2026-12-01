import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '@/api/client';

export interface Year {
  id: number;
  name: string;
  startDate?: string | null;
  schoolZone?: string | null;
}

/**
 * Position de l'année la plus récente, -1 sans année. L'API renvoie les années de la plus ancienne
 * à la plus récente, par date de rentrée, et met à la fin celles qui n'en ont pas encore : la plus
 * récente est donc la dernière qui a une date de rentrée, ou la dernière tout court si aucune n'en a.
 */
export function latestYearIndex(years: ReadonlyArray<Pick<Year, 'startDate'>>): number {
  for (let index = years.length - 1; index >= 0; index--) {
    if (years[index].startDate) return index;
  }
  return years.length - 1;
}

export const useYearsStore = defineStore('years', () => {
  const years = ref<Year[]>([]);
  const selectedYearIndex = ref(0);
  const isLoaded = ref(false);

  const selectedYear = computed(() => {
    return years.value[selectedYearIndex.value]?.name || 'Aucune année';
  });

  const selectedYearId = computed(() => {
    return years.value[selectedYearIndex.value]?.id ?? null;
  });

  function selectPrevious(): void {
    if (selectedYearIndex.value > 0) {
      selectedYearIndex.value--;
    }
  }

  function selectNext(): void {
    if (selectedYearIndex.value < years.value.length - 1) {
      selectedYearIndex.value++;
    }
  }

  function selectYear(id: number): void {
    const index = years.value.findIndex((y) => y.id === id);
    if (index !== -1) {
      selectedYearIndex.value = index;
    }
  }

  async function fetchYears(force = false): Promise<void> {
    if (isLoaded.value && !force && years.value.length > 0) {
      return;
    }
    try {
      const response = await api.get<Year[]>('/years', {
        cache: force ? { forceRefresh: true } : undefined,
      });
      const firstLoad = !isLoaded.value;
      years.value = response.data;
      isLoaded.value = true;
      // Au premier chargement, toutes les pages partent de l'année la plus récente.
      if (firstLoad) {
        selectedYearIndex.value = Math.max(0, latestYearIndex(years.value));
      } else if (selectedYearIndex.value >= years.value.length) {
        selectedYearIndex.value = Math.max(0, years.value.length - 1);
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des années:', error);
    }
  }

  return {
    years,
    selectedYearIndex,
    selectedYear,
    selectedYearId,
    isLoaded,
    selectPrevious,
    selectNext,
    selectYear,
    fetchYears,
  };
});
