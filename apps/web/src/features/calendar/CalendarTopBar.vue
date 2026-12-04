<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed, watch, useId } from 'vue';
import { useTeachingService } from '@/services/teachingService';
import { usePeriodService } from '@/services/periodsService';
import { useYearsStore } from '@/stores/yearsStore';
import SearchBar from '@/ui/SearchBar.vue';
import Filter from '@/ui/Filter.vue';
import Icon from '@/ui/Icon.vue';
import { Teaching } from '@/types/models/teachings';
import { filterTeachings } from '@/features/calendar/filterTeachings';
import { sortTeachings } from '@/features/teachings/sortTeachings';
import { teachingPeriodIds, WHOLE_YEAR } from '@/features/teachings/teachingPeriods';
import { usePromotionService } from '@/services/groups/promotionService';
import type { Promotion } from '@/types/models/groups';
import { teachingToShow } from '@/features/calendar/teachingToShow';
import {
  periodChoices,
  periodNumbersLabel,
  type PeriodChoice,
} from '@/features/calendar/periodChoices';

// `null` : l'année choisie n'a pas d'enseignement, la grille se vide.
const emit = defineEmits<{ teachingSelected: [teaching: Teaching | null] }>();

const yearsStore = useYearsStore();
const listId = useId();
const container = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);

const selectedTeaching = ref<Teaching | null>(null);
const teachings = ref<Teaching[]>([]);
const promotions = ref<Promotion[]>([]);
const searchQuery = ref('');
const showTeachingsList = ref(false);
const selectedPeriodId = ref(0);

// Périodes de l'année affichée : leurs identifiants changent d'une année à l'autre.
const periods = ref<PeriodChoice[]>([]);

/** Semestres d'un enseignement : le sien, ou ceux de sa promotion s'il est sur toute l'année. */
const periodIdsOf = (teaching: Teaching): number[] => teachingPeriodIds(teaching, promotions.value);

// Enseignements du semestre affiché qui correspondent à la recherche, dans l'ordre des intitulés.
const filteredTeachings = computed(() => {
  const currentPeriodId = periods.value[selectedPeriodId.value]?.id;
  if (currentPeriodId === undefined) return [];
  const ofPeriod = teachings.value.filter((teaching) =>
    periodIdsOf(teaching).includes(currentPeriodId),
  );
  return filterTeachings(ofPeriod, searchQuery.value);
});

/** Pastille du bouton : « 1 », ou « 1-2 » pour un enseignement sur toute l'année. */
const selectedPeriodsLabel = computed(() => {
  if (!selectedTeaching.value) return '–';
  return periodNumbersLabel(periodIdsOf(selectedTeaching.value), periods.value);
});

const handleSearch = (event: Event) => {
  const target = event.target as HTMLInputElement;
  searchQuery.value = target.value;
};

const handlePreviousPeriod = () => {
  if (!periods.value.length) return;
  selectedPeriodId.value =
    selectedPeriodId.value === 0 ? periods.value.length - 1 : selectedPeriodId.value - 1;
};

const handleNextPeriod = () => {
  selectedPeriodId.value =
    selectedPeriodId.value < periods.value.length - 1 ? selectedPeriodId.value + 1 : 0;
};

const closeTeachingsList = (focusTrigger = false) => {
  showTeachingsList.value = false;
  if (focusTrigger) trigger.value?.focus();
};

const applyTeaching = (teaching: Teaching | null) => {
  selectedTeaching.value = teaching;
  emit('teachingSelected', teaching);
};

const selectTeaching = (teaching: Teaching) => {
  applyTeaching(teaching);
  closeTeachingsList(true);
};

const toggleTeachingsList = () => {
  // La barre de recherche est recréée à chaque ouverture : la recherche repart de zéro avec elle.
  if (!showTeachingsList.value) searchQuery.value = '';
  showTeachingsList.value = !showTeachingsList.value;
};

const fetchTeachings = async (yearId: number) => {
  try {
    const [periodsData, promotionsData] = await Promise.all([
      usePeriodService().getPeriods(yearId),
      usePromotionService().getPromotions(yearId),
    ]);
    const yearTeachings = sortTeachings(
      await useTeachingService().getTeachings(yearId, periodsData),
    );
    // Année quittée pendant le chargement : la réponse de l'année affichée la remplacera.
    if (yearsStore.selectedYearId !== yearId) return;
    promotions.value = promotionsData;
    periods.value = periodChoices(periodsData);
    if (selectedPeriodId.value >= periods.value.length) selectedPeriodId.value = 0;
    teachings.value = yearTeachings;

    const next = teachingToShow(teachings.value, selectedTeaching.value?.id);
    if (next?.id === selectedTeaching.value?.id) return;

    if (next) {
      const firstPeriodId = periodIdsOf(next)[0];
      const periodIndex = periods.value.findIndex((period) => period.id === firstPeriodId);
      if (periodIndex !== -1) {
        selectedPeriodId.value = periodIndex;
      }
    }

    applyTeaching(next);
  } catch (error) {
    console.error('Erreur lors de la récupération des enseignements:', error);
  }
};

// Les enseignements sont ceux de l'année choisie en haut de la page.
watch(
  () => yearsStore.selectedYearId,
  (yearId) => {
    if (yearId !== null) void fetchTeachings(yearId);
  },
  { immediate: true },
);

// Fermer la liste quand on clique ailleurs
const onDocumentClick = (e: MouseEvent) => {
  if (!container.value?.contains(e.target as Node)) closeTeachingsList();
};

onMounted(() => {
  document.addEventListener('click', onDocumentClick);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick);
});
</script>

<template>
  <div
    ref="container"
    class="teachings-container relative"
    @keydown.escape="closeTeachingsList(true)"
  >
    <button
      ref="trigger"
      type="button"
      class="flex w-full items-stretch overflow-hidden rounded-ctl border border-slate-300 bg-white text-left shadow-card hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
      :aria-expanded="showTeachingsList"
      :aria-controls="listId"
      @click="toggleTeachingsList"
    >
      <span
        v-if="selectedTeaching"
        class="flex flex-col items-center justify-center bg-brand-tint px-3 text-xs font-bold leading-tight text-brand-ink"
      >
        <span>S</span>
        <span>{{ selectedPeriodsLabel }}</span>
      </span>
      <span class="flex min-w-0 flex-1 items-center justify-between gap-3 px-3 py-2">
        <span class="max-w-[300px] truncate font-semibold text-ink">
          {{ selectedTeaching ? selectedTeaching.name : 'Sélectionner un enseignement' }}
        </span>
        <Icon name="ChevronDown" :size="16" color="currentColor" />
      </span>
    </button>

    <!-- Liste des enseignements -->
    <div
      v-if="showTeachingsList"
      :id="listId"
      role="dialog"
      aria-label="Choisir un enseignement"
      class="absolute left-0 top-full z-50 mt-1.5 w-80 max-w-[calc(100vw-24px)] rounded-card border border-slate-300 bg-white p-4 shadow-pop"
    >
      <h3 class="mb-3 text-base font-bold text-ink">Enseignements</h3>

      <SearchBar placeholder="Rechercher un enseignement..." class="mb-3" @input="handleSearch" />

      <Filter
        :selected-item-name="periods[selectedPeriodId]?.name ?? '–'"
        has-border
        label="Semestre"
        class="mb-3 w-full"
        @previous="handlePreviousPeriod"
        @next="handleNextPeriod"
      />

      <ul v-if="filteredTeachings.length" class="max-h-48 overflow-y-auto">
        <li v-for="teaching in filteredTeachings" :key="teaching.id">
          <button
            type="button"
            :aria-pressed="selectedTeaching?.id === teaching.id"
            :class="[
              'w-full rounded-md px-2 py-2 text-left text-sm text-ink hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500',
              { 'bg-slate-100 font-semibold': selectedTeaching?.id === teaching.id },
            ]"
            @click="selectTeaching(teaching)"
          >
            {{ teaching.name }}
            <span
              v-if="teaching.promotion_id != null"
              class="ml-1.5 inline-block whitespace-nowrap rounded-full bg-slate-200 px-2 text-xs font-semibold text-ink-muted"
              >{{ WHOLE_YEAR }}</span
            >
          </button>
        </li>
      </ul>
      <p v-else class="px-2 py-2 text-sm text-ink-muted">Aucun enseignement pour ce semestre.</p>
    </div>
  </div>
</template>

<style scoped>
.teachings-container {
  min-width: 200px;
}
</style>
