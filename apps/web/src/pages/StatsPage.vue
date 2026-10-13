<script setup lang="ts">
import { computed, onMounted, reactive, ref, toRefs } from 'vue';
import type {
  StatLine,
  TeacherHoursRow,
  Week as ApiWeek,
  YearStats,
} from '@unilim-edt/shared';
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

async function loadStats() {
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
      typeStats: toItems(stats.data.courseTypes),
      dayStats: toItems(stats.data.weekdays),
      promotionStats: toItems(stats.data.promotions),
      evalStats: toItems(stats.data.evaluations),
      weeks: weekList.data.map((week) => ({ id: week.id, week_number: week.number })),
      promotions: promotionList.data,
    });
    loadError.value = '';
  } catch (error) {
    loadError.value = errorMessage(error);
  }
}
onMounted(loadStats);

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

const chartColors = [
  '#FF6384',
  '#36A2EB',
  '#FFCE56',
  '#4BC0C0',
  '#9966FF',
  '#FF9F40',
  '#C9CBCF',
  '#E7E9ED',
  '#71B37C',
  '#EC932F',
  '#E15D44',
];

// Reusable function for Bar Chart Data
const getBarData = (stats: StatItem[], label: string) => ({
  labels: stats.map((s) => s.label),
  datasets: [
    {
      label: label,
      data: stats.map((s) => s.total_hours),
      backgroundColor: '#36A2EB',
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

const getTypeColor = (label: string) => {
  switch (label.toUpperCase()) {
    case 'CM':
      return '#FFFF0C'; // Jaune
    case 'TD':
      return '#FFBBB4'; // Rose (Salmon)
    case 'TP':
      return '#86CEFA'; // Bleu
    case 'SAE':
      return '#A0FFA0'; // Vert
    case 'DS':
      return '#FF0000'; // Rouge
    default:
      return '#E5E7EB'; // Gris par défaut
  }
};

const roomsData = computed(() => getBarData(props.roomsStats, 'Heures par Salle'));
const teachersData = computed(() => getBarData(props.teachersStats, 'Heures par Enseignant'));
const typeData = computed(() => ({
  labels: props.typeStats.map((s) => s.label),
  datasets: [
    {
      data: props.typeStats.map((s) => s.total_hours),
      backgroundColor: props.typeStats.map((s) => getTypeColor(s.label)),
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
        s.label === 'Évaluation' ? '#FF10F0' : '#36A2EB',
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
      alert('Aucun cours trouvé pour la sélection actuelle.');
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
    <p v-if="loadError" class="m-4 rounded bg-yellow-50 p-3 text-sm text-yellow-800">
      {{ loadError }}
    </p>
    <div class="py-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
        <h2 class="font-semibold text-xl text-gray-800 leading-tight">Statistiques Globales</h2>
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div class="flex items-center gap-2">
            <label for="year-select" class="text-sm font-medium text-gray-700 whitespace-nowrap"
              >Année :</label
            >
            <select
              id="year-select"
              v-model="yearId"
              class="block w-full md:w-36 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              @change="handleYearChange"
            >
              <option v-for="year in years" :key="year.id" :value="year.id">
                {{ year.name }}
              </option>
            </select>
          </div>
          <div class="flex items-center gap-2 relative">
            <label class="text-sm font-medium text-gray-700 whitespace-nowrap">Semaines :</label>
            <div class="relative">
              <button
                type="button"
                class="block w-full md:w-56 rounded-md border-gray-300 border shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm bg-white px-3 py-2 text-left flex items-center justify-between"
                @click="showWeekDropdown = !showWeekDropdown"
              >
                <span class="truncate">{{ selectedWeeksLabel }}</span>
                <svg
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
              class="block w-full md:w-48 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              @change="handleFilterChange"
            >
              <option value="">Toutes</option>
              <option v-for="promotion in promotions" :key="promotion.id" :value="promotion.id">
                {{ promotion.name }}
              </option>
            </select>
          </div>
          <button type="button" class="export-button" @click="openExportPopup">
            <span>Exporter en CSV</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <!-- Types Cours -->
        <div class="bg-white p-6 rounded-lg shadow h-96 flex flex-col">
          <h3 class="text-lg font-bold mb-4">Répartition par Type (Heures)</h3>
          <div class="flex-1 min-h-0 relative">
            <Doughnut :data="typeData" :options="barOptions" />
          </div>
        </div>

        <!-- Evaluation Ratio -->
        <div class="bg-white p-6 rounded-lg shadow h-96 flex flex-col">
          <h3 class="text-lg font-bold mb-4">Ratio Cours vs Évaluation</h3>
          <div class="flex-1 min-h-0 relative">
            <Pie :data="evalData" :options="barOptions" />
          </div>
        </div>

        <!-- Jours -->
        <div class="bg-white p-6 rounded-lg shadow h-96 flex flex-col">
          <h3 class="text-lg font-bold mb-4">Répartition par Jour</h3>
          <div class="flex-1 min-h-0 relative">
            <Bar :data="dayData" :options="barOptions" />
          </div>
        </div>

        <!-- Promotions -->
        <div class="bg-white p-6 rounded-lg shadow h-96 flex flex-col">
          <h3 class="text-lg font-bold mb-4">Répartition par Promotion</h3>
          <div class="flex-1 min-h-0 relative">
            <Doughnut :data="promotionData" :options="barOptions" />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        <!-- Rooms -->
        <div class="bg-white p-6 rounded-lg shadow h-[30rem] flex flex-col">
          <h3 class="text-lg font-bold mb-4">Top 10 Salles les plus utilisées</h3>
          <div class="flex-1 min-h-0 relative">
            <Bar :data="roomsData" :options="horizontalBarOptions" />
          </div>
        </div>

        <!-- Teachers -->
        <div class="bg-white p-6 rounded-lg shadow h-[30rem] flex flex-col">
          <h3 class="text-lg font-bold mb-4">Top 10 Enseignants (Volume Horaire)</h3>
          <div class="flex-1 min-h-0 relative">
            <Bar :data="teachersData" :options="horizontalBarOptions" />
          </div>
        </div>
      </div>
    </div>

    <!-- Popup de sélection des années pour l'export CSV -->
    <Popup
      :show="showExportPopup"
      title="Exporter les heures"
      custom-class="w-[480px] max-w-[95vw]"
      @close="showExportPopup = false"
    >
      <div class="flex flex-col gap-4">
        <!-- Sélection des années -->
        <div>
          <div class="flex items-center justify-between mb-2">
            <label class="text-sm font-semibold text-gray-700">Années à exporter :</label>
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
          <label class="block text-xs font-semibold text-gray-700 mb-2"
            >Semaines à exporter :</label
          >
          <div class="space-y-1.5 text-xs text-gray-700">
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
        <div class="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <button
            type="button"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            @click="showExportPopup = false"
          >
            Annuler
          </button>
          <button
            type="button"
            class="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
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
<style>
.export-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  background: white;
  font-weight: 600;
  font-size: 0.875rem;
  color: #374151;
  transition: all 0.2s ease;
  cursor: pointer;
}

.export-button:hover:enabled {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
  transform: translateY(-1px);
}

.export-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
