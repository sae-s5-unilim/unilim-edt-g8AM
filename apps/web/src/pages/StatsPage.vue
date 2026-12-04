<script setup lang="ts">
import { computed, onMounted, reactive, ref, toRefs } from 'vue';
import type { StatLine, TeacherHoursRow, Week as ApiWeek, YearStats } from '@unilim-edt/shared';
import { api, errorMessage } from '@/api/client';
import MainLayout from '@/layouts/MainLayout.vue';
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale,
  ArcElement,
} from 'chart.js';
import { Bar, Doughnut, Pie } from 'vue-chartjs';
import Popup from '@/ui/popup/Popup.vue';
import { useYearsStore } from '@/stores/yearsStore';
import { buildTeacherHoursCsv, type TeacherHoursDataByYear } from './statsExport';
import StatsChartCard from '@/features/stats/StatsChartCard.vue';
import {
  STATS_BAR_COLOR,
  STATS_EVALUATION_COLOR,
  STATS_PALETTE,
  courseTypeColor,
  sortByLabel,
  sortCourseTypes,
  statsKpis,
} from '@/features/stats/statsRows';
import { getSlotTypes } from '@/services/displayService';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

interface StatItem {
  label: string;
  total_hours: number;
}

interface Week {
  id: number;
  week_number: number;
}

interface Promotion {
  id: number;
  name: string;
}

interface StatsData {
  roomsStats: StatItem[];
  teachersStats: StatItem[];
  typeStats: StatItem[];
  dayStats: StatItem[];
  promotionStats: StatItem[];
  evalStats: StatItem[];
  weeks: Week[];
  promotions: Promotion[];
  selectedWeeks?: number[];
  selectedPromotion?: number;
}

// Autrefois fournies par Laravel à l'ouverture de la page ; désormais demandées à l'API
// (GET /api/years/:yearId/stats, axe « Calendrier et EDT »).
const props = reactive<StatsData>({
  roomsStats: [],
  teachersStats: [],
  typeStats: [],
  dayStats: [],
  promotionStats: [],
  evalStats: [],
  weeks: [],
  promotions: [],
});
const { weeks, promotions } = toRefs(props);
const yearsStore = useYearsStore();
const years = computed(() => yearsStore.years);
const yearId = ref<number | null>(null);
const loadError = ref('');
const loading = ref(false);

async function loadStats() {
  loading.value = true;
  try {
    if (!yearsStore.isLoaded || yearsStore.years.length === 0) {
      await yearsStore.fetchYears();
    }
    if (yearId.value === null) {
      yearId.value = yearsStore.selectedYearId ?? yearsStore.years[0]?.id ?? null;
    }
    if (yearId.value === null) return;
    /** Les graphiques lisent `total_hours`, l'API renvoie `totalHours`. */
    const toItems = (lines: StatLine[]): StatItem[] =>
      lines.map((line) => ({ label: line.label, total_hours: line.totalHours }));

    const [stats, weekList, promotionList] = await Promise.all([
      api.get<YearStats>(`/years/${yearId.value}/stats`, {
        params: { weekIds: selectedWeekIds.value, promotionId: promotionId.value || undefined },
      }),
      api.get<ApiWeek[]>(`/years/${yearId.value}/weeks`),
      api.get<Promotion[]>(`/years/${yearId.value}/promotions`),
    ]);

    // L'API nomme ses blocs simplement ; les graphiques attendent les noms d'origine.
    Object.assign(props, {
      roomsStats: toItems(stats.data.rooms),
      teachersStats: toItems(stats.data.teachers),
      // Ordre fixe : quand le filtre change, les graphiques se redimensionnent sans se réordonner.
      typeStats: sortCourseTypes(toItems(stats.data.courseTypes)),
      dayStats: toItems(stats.data.weekdays),
      promotionStats: sortByLabel(toItems(stats.data.promotions)),
      evalStats: sortByLabel(toItems(stats.data.evaluations)),
      weeks: weekList.data.map((week) => ({ id: week.id, week_number: week.number })),
      promotions: promotionList.data,
    });
    loadError.value = '';
  } catch (error) {
    loadError.value = errorMessage(error);
  } finally {
    loading.value = false;
  }
}
onMounted(loadStats);

// Couleurs des types de cours réglées dans l'application, comme dans l'emploi du temps.
const courseTypeColors = ref<Record<string, string>>({});
onMounted(async () => {
  try {
    const types = await getSlotTypes();
    courseTypeColors.value = Object.fromEntries(types.map((type) => [type.acronym, type.color]));
  } catch {
    // Sans réponse de l'API, les couleurs du thème servent (voir courseTypeColor).
  }
});

async function handleYearChange() {
  if (yearId.value === null) return;
  yearsStore.selectYear(yearId.value);
  selectedWeekIds.value = [];
  promotionId.value = '';
  await loadStats();
}

const selectedWeekIds = ref<number[]>(props.selectedWeeks || []);
const promotionId = ref(props.selectedPromotion || '');
const showWeekDropdown = ref(false);

// État de l'export CSV
const showExportPopup = ref(false);
const exportYearIds = ref<number[]>([]);
const exportWeeksScope = ref<'filtered' | 'all'>('filtered');
const exporting = ref(false);

function openExportPopup() {
  if (yearId.value !== null) {
    exportYearIds.value = [yearId.value];
  } else if (years.value.length > 0) {
    exportYearIds.value = [years.value[0].id];
  } else {
    exportYearIds.value = [];
  }
  exportWeeksScope.value = selectedWeekIds.value.length > 0 ? 'filtered' : 'all';
  showExportPopup.value = true;
}

function toggleExportYear(id: number) {
  const index = exportYearIds.value.indexOf(id);
  if (index === -1) {
    exportYearIds.value.push(id);
  } else {
    exportYearIds.value.splice(index, 1);
  }
}

function selectAllExportYears() {
  exportYearIds.value = years.value.map((y) => y.id);
}

function clearAllExportYears() {
  exportYearIds.value = [];
}

const toggleWeek = (weekId: number) => {
  const index = selectedWeekIds.value.indexOf(weekId);
  if (index === -1) {
    selectedWeekIds.value.push(weekId);
  } else {
    selectedWeekIds.value.splice(index, 1);
  }
  handleFilterChange();
};

const selectAllWeeks = () => {
  selectedWeekIds.value = props.weeks.map((w) => w.id);
  handleFilterChange();
};

const clearAllWeeks = () => {
  selectedWeekIds.value = [];
  handleFilterChange();
};

const selectedWeeksLabel = computed(() => {
  if (selectedWeekIds.value.length === 0) return 'Toutes les semaines';
  if (selectedWeekIds.value.length === props.weeks.length) return 'Toutes les semaines';
  if (selectedWeekIds.value.length === 1) {
    const week = props.weeks.find((w) => w.id === selectedWeekIds.value[0]);
    return week ? `Semaine ${week.week_number}` : 'Toutes les semaines';
  }
  return `${selectedWeekIds.value.length} semaines sélectionnées`;
});

const handleFilterChange = () => {
  void loadStats();
};

// Couleurs pastel de la maquette : voir features/stats/statsRows.ts.
const chartColors = STATS_PALETTE;

// Reusable function for Bar Chart Data
const getBarData = (stats: StatItem[], label: string) => ({
  labels: stats.map((s) => s.label),
  datasets: [
    {
      label: label,
      data: stats.map((s) => s.total_hours),
      backgroundColor: STATS_BAR_COLOR,
    },
  ],
});

// Reusable for Doughnut/Pie
const getDoughnutData = (stats: StatItem[]) => ({
  labels: stats.map((s) => s.label),
  datasets: [
    {
      data: stats.map((s) => s.total_hours),
      backgroundColor: chartColors,
    },
  ],
});

const barOptions = {
  responsive: true,
  maintainAspectRatio: false,
};

const horizontalBarOptions = {
  responsive: true,
  maintainAspectRatio: false,
  indexAxis: 'y' as const,
};

const kpis = computed(() => statsKpis(props.typeStats, props.evalStats));
/** Aucune heure placée pour la sélection : un message plutôt que six graphiques vides. */
const isEmpty = computed(() => !loading.value && !loadError.value && kpis.value.hours === 0);

const roomsData = computed(() => getBarData(props.roomsStats, 'Heures par Salle'));
const teachersData = computed(() => getBarData(props.teachersStats, 'Heures par Enseignant'));
const typeData = computed(() => ({
  labels: props.typeStats.map((s) => s.label),
  datasets: [
    {
      data: props.typeStats.map((s) => s.total_hours),
      backgroundColor: props.typeStats.map((s) => courseTypeColor(s.label, courseTypeColors.value)),
    },
  ],
}));
const dayData = computed(() => getBarData(props.dayStats, 'Heures par Jour'));
const promotionData = computed(() => getDoughnutData(props.promotionStats));
const evalData = computed(() => ({
  labels: props.evalStats.map((s) => s.label),
  datasets: [
    {
      data: props.evalStats.map((s) => s.total_hours),
      backgroundColor: props.evalStats.map((s) =>
        s.label === 'Évaluation' ? STATS_EVALUATION_COLOR : STATS_BAR_COLOR,
      ),
    },
  ],
}));

async function exportCsv() {
  if (exportYearIds.value.length === 0) {
    alert('Veuillez sélectionner au moins une année à exporter.');
    return;
  }

  exporting.value = true;

  try {
    const yearMap = new Map(years.value.map((y) => [y.id, y.name]));
    const dataByYear: TeacherHoursDataByYear[] = [];

    for (const yId of exportYearIds.value) {
      const yearName = yearMap.get(yId) ?? `Année ${yId}`;

      let targetWeekIds: number[] = [];

      if (
        yId === yearId.value &&
        exportWeeksScope.value === 'filtered' &&
        selectedWeekIds.value.length > 0
      ) {
        targetWeekIds = [...selectedWeekIds.value];
      } else if (yId === yearId.value && props.weeks.length > 0) {
        targetWeekIds = props.weeks.map((w) => w.id);
      } else {
        const weeksRes = await api.get<ApiWeek[]>(`/years/${yId}/weeks`);
        targetWeekIds = (weeksRes.data || []).map((w) => w.id);
      }

      if (targetWeekIds.length === 0) continue;

      const response = await api.get<TeacherHoursRow[]>(`/years/${yId}/teacher-hours`, {
        params: { weekIds: targetWeekIds },
      });
      const rows = Array.isArray(response.data) ? response.data : [];

      dataByYear.push({
        yearId: yId,
        yearName,
        rows,
      });
    }

    const filteredWeekNumbers =
      exportYearIds.value.length === 1 &&
      exportYearIds.value[0] === yearId.value &&
      exportWeeksScope.value === 'filtered' &&
      selectedWeekIds.value.length > 0
        ? props.weeks.filter((w) => selectedWeekIds.value.includes(w.id)).map((w) => w.week_number)
        : undefined;

    const result = buildTeacherHoursCsv(dataByYear, { filteredWeekNumbers });

    if (result.totalHoursRows === 0 || result.rows.length === 0) {
      alert('Aucun cours à exporter : seules les semaines marquées « réalisées » sont comptées.');
      return;
    }

    const blob = new Blob([result.csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = result.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showExportPopup.value = false;
  } catch (error) {
    console.error("Erreur lors de l'exportation CSV:", error);
    alert("Une erreur est survenue lors de l'export des données.");
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <MainLayout>
    <div class="flex flex-col gap-5 py-2">
      <p v-if="loadError" class="banner-error" role="alert">{{ loadError }}</p>
      <div class="page-head">
        <h1 class="page-title">Statistiques globales</h1>
        <!-- Les filtres passent à la ligne quand la place manque (écran de 1024 px). -->
        <div
          class="flex max-w-full flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3"
        >
          <div class="flex items-center gap-2">
            <label for="year-select" class="text-sm font-medium text-gray-700 whitespace-nowrap"
              >Année :</label
            >
            <select
              id="year-select"
              v-model="yearId"
              class="block w-full md:w-36 rounded-ctl border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              @change="handleYearChange"
            >
              <option v-for="year in years" :key="year.id" :value="year.id">
                {{ year.name }}
              </option>
            </select>
          </div>
          <div class="flex items-center gap-2 relative" @keydown.esc="showWeekDropdown = false">
            <span id="stats-weeks-label" class="text-sm font-medium text-gray-700 whitespace-nowrap"
              >Semaines :</span
            >
            <div class="relative">
              <button
                type="button"
                aria-labelledby="stats-weeks-label stats-weeks-value"
                :aria-expanded="showWeekDropdown"
                class="block w-full md:w-56 rounded-ctl border-slate-300 border focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm bg-white px-3 py-2 text-left flex items-center justify-between"
                @click="showWeekDropdown = !showWeekDropdown"
              >
                <span id="stats-weeks-value" class="truncate">{{ selectedWeeksLabel }}</span>
                <svg
                  aria-hidden="true"
                  class="w-4 h-4 ml-2 flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>
              <div
                v-if="showWeekDropdown"
                class="absolute z-50 mt-1 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"
              >
                <div class="sticky top-0 bg-gray-50 border-b border-gray-200 px-3 py-2 flex gap-2">
                  <button
                    type="button"
                    class="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                    @click="selectAllWeeks"
                  >
                    Tout sélectionner
                  </button>
                  <span class="text-gray-300">|</span>
                  <button
                    type="button"
                    class="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                    @click="clearAllWeeks"
                  >
                    Tout désélectionner
                  </button>
                </div>
                <label
                  v-for="week in weeks"
                  :key="week.id"
                  class="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    :checked="selectedWeekIds.includes(week.id)"
                    class="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 mr-2"
                    @change="toggleWeek(week.id)"
                  />
                  <span class="text-sm">Semaine {{ week.week_number }}</span>
                </label>
              </div>
            </div>
            <!-- Overlay pour fermer le dropdown en cliquant ailleurs -->
            <div
              v-if="showWeekDropdown"
              class="fixed inset-0 z-40"
              @click="showWeekDropdown = false"
            ></div>
          </div>
          <div class="flex items-center gap-2">
            <label
              for="promotion-select"
              class="text-sm font-medium text-gray-700 whitespace-nowrap"
              >Promotion :</label
            >
            <select
              id="promotion-select"
              v-model="promotionId"
              class="block w-full md:w-48 rounded-ctl border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              @change="handleFilterChange"
            >
              <option value="">Toutes</option>
              <option v-for="promotion in promotions" :key="promotion.id" :value="promotion.id">
                {{ promotion.name }}
              </option>
            </select>
          </div>
          <button type="button" class="btn" @click="openExportPopup">Exporter en CSV</button>
        </div>
      </div>

      <div v-if="isEmpty" class="state-empty">
        <h2 class="text-base font-bold text-ink">Aucune donnée pour cette sélection</h2>
        <p>Aucun cours placé sur les semaines ou la promotion choisies.</p>
      </div>

      <template v-else>
        <div class="grid grid-cols-2 gap-3">
          <div class="card p-4">
            <p class="text-xs font-semibold text-ink-muted">Heures placées</p>
            <p class="text-2xl font-bold text-ink">
              {{ kpis.hours.toLocaleString('fr-FR') }} <span class="text-sm font-normal">h</span>
            </p>
          </div>
          <div class="card p-4">
            <p class="text-xs font-semibold text-ink-muted">Part d’évaluations</p>
            <p class="text-2xl font-bold text-ink">{{ kpis.evaluationShare }}</p>
          </div>
        </div>

        <div :class="['grid grid-cols-1 md:grid-cols-2 gap-5', { 'opacity-60': loading }]">
          <StatsChartCard
            title="Répartition par type (heures)"
            :rows="props.typeStats"
            label-header="Type"
          >
            <Doughnut :data="typeData" :options="barOptions" />
          </StatsChartCard>
          <StatsChartCard title="Ratio cours / évaluation" :rows="props.evalStats">
            <Pie :data="evalData" :options="barOptions" />
          </StatsChartCard>
          <StatsChartCard title="Répartition par jour" :rows="props.dayStats" label-header="Jour">
            <Bar :data="dayData" :options="barOptions" />
          </StatsChartCard>
          <StatsChartCard
            title="Répartition par promotion"
            :rows="props.promotionStats"
            label-header="Promotion"
          >
            <Doughnut :data="promotionData" :options="barOptions" />
          </StatsChartCard>
          <StatsChartCard
            title="Top 10 des salles les plus utilisées"
            :rows="props.roomsStats"
            label-header="Salle"
            tall
          >
            <Bar :data="roomsData" :options="horizontalBarOptions" />
          </StatsChartCard>
          <StatsChartCard
            title="Top 10 des enseignants (volume horaire)"
            :rows="props.teachersStats"
            label-header="Enseignant"
            tall
          >
            <Bar :data="teachersData" :options="horizontalBarOptions" />
          </StatsChartCard>
        </div>
      </template>
    </div>

    <!-- Popup de sélection des années pour l'export CSV -->
    <Popup
      :show="showExportPopup"
      title="Exporter les heures"
      custom-class="w-[480px] max-w-[95vw]"
      @close="showExportPopup = false"
    >
      <div class="flex flex-col gap-4">
        <p class="text-sm text-gray-700">
          Seules les semaines marquées « réalisées » dans l’emploi du temps sont comptées.
        </p>
        <!-- Sélection des années -->
        <div>
          <div class="flex items-center justify-between mb-2">
            <span id="stats-export-years" class="text-sm font-semibold text-gray-700"
              >Années à exporter :</span
            >
            <div v-if="years.length > 1" class="flex items-center gap-1.5 text-xs text-indigo-600">
              <button
                type="button"
                class="hover:underline hover:text-indigo-800"
                @click="selectAllExportYears"
              >
                Tout cocher
              </button>
              <span class="text-gray-300">|</span>
              <button
                type="button"
                class="hover:underline hover:text-indigo-800"
                @click="clearAllExportYears"
              >
                Tout décocher
              </button>
            </div>
          </div>

          <div
            v-if="years.length === 0"
            class="text-sm text-gray-500 py-3 text-center border rounded-lg bg-gray-50"
          >
            Aucune année disponible
          </div>
          <div
            v-else
            role="group"
            aria-labelledby="stats-export-years"
            class="border border-gray-200 rounded-lg p-2 max-h-48 overflow-y-auto space-y-1 divide-y divide-gray-100"
          >
            <label
              v-for="year in years"
              :key="year.id"
              class="flex items-center gap-3 px-2 py-1.5 hover:bg-gray-50 rounded cursor-pointer select-none"
            >
              <input
                type="checkbox"
                :value="year.id"
                :checked="exportYearIds.includes(year.id)"
                class="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                @change="toggleExportYear(year.id)"
              />
              <span class="text-sm font-medium text-gray-800">{{ year.name }}</span>
              <span
                v-if="year.id === yearId"
                class="ml-auto text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-normal"
              >
                Année active
              </span>
            </label>
          </div>
          <p v-if="exportYearIds.length === 0" class="mt-1 text-xs text-red-600">
            Veuillez sélectionner au moins une année.
          </p>
        </div>

        <!-- Périmètre des semaines si seule l'année active est cochée et qu'il y a un filtre actif -->
        <div
          v-if="
            exportYearIds.length === 1 &&
            exportYearIds[0] === yearId &&
            selectedWeekIds.length > 0 &&
            selectedWeekIds.length < props.weeks.length
          "
          class="bg-gray-50 border border-gray-200 rounded-lg p-3"
        >
          <span id="stats-export-weeks" class="block text-xs font-semibold text-gray-700 mb-2"
            >Semaines à exporter :</span
          >
          <div
            role="radiogroup"
            aria-labelledby="stats-export-weeks"
            class="space-y-1.5 text-xs text-gray-700"
          >
            <label class="flex items-center gap-2 cursor-pointer">
              <input
                v-model="exportWeeksScope"
                type="radio"
                value="filtered"
                class="text-indigo-600 focus:ring-indigo-500"
              />
              <span>Semaines filtrées sur la page ({{ selectedWeekIds.length }} semaine(s))</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input
                v-model="exportWeeksScope"
                type="radio"
                value="all"
                class="text-indigo-600 focus:ring-indigo-500"
              />
              <span>Toutes les semaines de l'année</span>
            </label>
          </div>
        </div>

        <p v-else-if="exportYearIds.length > 1" class="text-xs text-gray-500 italic">
          Toutes les semaines des années sélectionnées seront incluses dans l'export CSV.
        </p>
      </div>

      <template #footer>
        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" class="btn" @click="showExportPopup = false">Annuler</button>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="exportYearIds.length === 0 || exporting"
            @click="exportCsv"
          >
            <span v-if="exporting">Export en cours…</span>
            <span v-else>Exporter le CSV</span>
          </button>
        </div>
      </template>
    </Popup>
  </MainLayout>
</template>
