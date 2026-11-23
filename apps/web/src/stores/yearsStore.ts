import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '@/api/client';

export interface Year {
  id: number;
  name: string;
  startDate?: string | null;
  schoolZone?: string | null;
}

const yearCollator = new Intl.Collator('fr', { numeric: true });

/**
 * Position de l'année la plus récente : celle dont le nom vient en dernier (« 2025-2026 » après
 * « 2024-2025 »), quel que soit l'ordre de création. -1 sans année.
 */
export function latestYearIndex(years: ReadonlyArray<Pick<Year, 'name'>>): number {
  return years.reduce(
    (best, year, index) =>
      best === -1 || yearCollator.compare(year.name, years[best].name) > 0 ? index : best,
    -1,
  );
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
