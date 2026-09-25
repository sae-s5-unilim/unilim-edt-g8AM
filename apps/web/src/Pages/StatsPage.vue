<script setup lang="ts">
import { computed, onMounted, reactive, ref, toRefs } from 'vue';
import type { StatLine, Week as ApiWeek, Year, YearStats } from '@unilim-edt/shared';
import { api, errorMessage } from '@/api/client';
import MainLayout from '@/Layouts/MainLayout.vue';
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale,
  ArcElement
} from 'chart.js';
import { Bar, Doughnut, Pie } from 'vue-chartjs';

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
const yearId = ref<number | null>(null);
const loadError = ref('');

async function loadStats() {
    try {
        if (yearId.value === null) {
            yearId.value = (await api.get<Year[]>('/years')).data[0]?.id ?? null;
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

const selectedWeekIds = ref<number[]>(props.selectedWeeks || []);
const promotionId = ref(props.selectedPromotion || '');
const showWeekDropdown = ref(false);
const exporting = ref(false);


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
    selectedWeekIds.value = props.weeks.map(w => w.id);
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
        const week = props.weeks.find(w => w.id === selectedWeekIds.value[0]);
        return week ? `Semaine ${week.week_number}` : 'Toutes les semaines';
    }
    return `${selectedWeekIds.value.length} semaines sélectionnées`;
});

const handleFilterChange = () => {
    void loadStats();
};


const chartColors = [
  '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40',
  '#C9CBCF', '#E7E9ED', '#71B37C', '#EC932F', '#E15D44'
];

// Reusable function for Bar Chart Data
const getBarData = (stats: StatItem[], label: string) => ({
  labels: stats.map(s => s.label),
  datasets: [{
    label: label,
    data: stats.map(s => s.total_hours),
    backgroundColor: '#36A2EB',
  }]
});

// Reusable for Doughnut/Pie
const getDoughnutData = (stats: StatItem[]) => ({
  labels: stats.map(s => s.label),
  datasets: [{
    data: stats.map(s => s.total_hours),
    backgroundColor: chartColors,
  }]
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
        case 'CM': return '#FFFF0C'; // Jaune
        case 'TD': return '#FFBBB4'; // Rose (Salmon)
        case 'TP': return '#86CEFA'; // Bleu
        case 'SAE': return '#A0FFA0'; // Vert
        case 'DS': return '#FF0000'; // Rouge
        default: return '#E5E7EB'; // Gris par défaut
    }
};

const roomsData = computed(() => getBarData(props.roomsStats, 'Heures par Salle'));
const teachersData = computed(() => getBarData(props.teachersStats, 'Heures par Enseignant'));
const typeData = computed(() => ({
  labels: props.typeStats.map(s => s.label),
  datasets: [{
    data: props.typeStats.map(s => s.total_hours),
    backgroundColor: props.typeStats.map(s => getTypeColor(s.label)),
  }]
}));
const dayData = computed(() => getBarData(props.dayStats, 'Heures par Jour'));
const promotionData = computed(() => getDoughnutData(props.promotionStats));
const evalData = computed(() => ({
  labels: props.evalStats.map(s => s.label),
  datasets: [{
    data: props.evalStats.map(s => s.total_hours),
    backgroundColor: props.evalStats.map(s => s.label === 'Évaluation' ? '#FF10F0' : '#36A2EB'),
  }]
}));


async function exportCsv() {
    exporting.value = true;

    try {
        // Si aucune semaine n'est cochée, on prend toutes les semaines disponibles
        const targetWeekIds = selectedWeekIds.value.length > 0
            ? selectedWeekIds.value
            : props.weeks.map(w => w.id);

        // Map id -> numéro de semaine pour un affichage lisible
        const weekNumberMap = new Map(props.weeks.map(w => [w.id, w.week_number]));

        // Appel à l'API pour récupérer les cours de ces semaines
        const params: Record<string, any> = {
            weekIdList: targetWeekIds,
        };
        const response = await api.get(`/years/${yearId.value}/teacher-hours`, { params });
        const events: any[] = Array.isArray(response.data) ? response.data : [];

        if (events.length === 0) {
            alert("Aucun cours trouvé pour la sélection actuelle.");
            return;
        }

        // Clé de regroupement : "Professeur__Semaine"
        const summary: Record<string, {
            teacher: string;
            week: string | number;
            cm: number;
            td: number;
            tp: number;
            total: number;
        }> = {};

        for (const ev of events) {
            if (ev.is_neutralized) continue;

            // Durée en heures (conversion minutes -> heures)
            const hours = (ev.duration || 0) / 60;
            if (hours <= 0) continue;

            const weekNum = ev.week_id ?? 'Inconnue';
            const type = (ev.type || '').toUpperCase();

            // Extraction des noms des professeurs
            const teacherNames: string[] = [];
            if (ev.teachers && ev.teachers.length > 0) {
                ev.teachers.forEach((t: any) => {
                    const name = t.user.acronym;
                    teacherNames.push(name);
                });
            } else {
                teacherNames.push('Non assigné');
            }

            // Cumul par prof et par semaine
            for (const teacher of teacherNames) {
                const key = `${teacher}__W${weekNum}`;

                if (!summary[key]) {
                    summary[key] = {
                        teacher,
                        week: `S${weekNum}`,
                        cm: 0,
                        td: 0,
                        tp: 0,
                        total: 0
                    };
                }

                if (type.includes('CM')) {
                    summary[key].cm += hours;
                } else if (type.includes('TD')) {
                    summary[key].td += hours;
                } else if (type.includes('TP')) {
                    summary[key].tp += hours;
                }

                summary[key].total += hours;
            }
        }

        // Génération des lignes CSV (point-virgule et virgule décimale pour Excel FR)
        const headers = ['Enseignant', 'Semaine', 'Heures CM', 'Heures TD', 'Heures TP', 'Total Heures Dues'];
        const rows = Object.values(summary).map(item => [
            `"${item.teacher.replace(/"/g, '""')}"`,
            `"${item.week}"`,
            item.cm.toFixed(2).replace('.', ','),
            item.td.toFixed(2).replace('.', ','),
            item.tp.toFixed(2).replace('.', ','),
            item.total.toFixed(2).replace('.', ',')
        ]);

        const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\r\n');

        // Téléchargement du fichier
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        // Crée un élément HTML <a> invisible en mémoire : <a></a>
        const link = document.createElement('a');

        let weeksStr = ""
        for (const id of targetWeekIds) {
            const weekNum = weekNumberMap.get(id);
            if (weekNum !== undefined) {
                weeksStr += `_S${weekNum}`;
            }
        }

        link.href = url;
        link.download = `heures_enseignants_${weeksStr}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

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
        <p v-if="loadError" class="m-4 rounded bg-yellow-50 p-3 text-sm text-yellow-800">{{ loadError }}</p>
        <div class="py-6">
            <div class="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <h2 class="font-semibold text-xl text-gray-800 leading-tight">
                    Statistiques Globales
                </h2>
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div class="flex items-center gap-2 relative">
                        <label class="text-sm font-medium text-gray-700 whitespace-nowrap">Semaines :</label>
                        <div class="relative">
                            <button
                                type="button"
                                @click="showWeekDropdown = !showWeekDropdown"
                                class="block w-full md:w-56 rounded-md border-gray-300 border shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm bg-white px-3 py-2 text-left flex items-center justify-between"
                            >
                                <span class="truncate">{{ selectedWeeksLabel }}</span>
                                <svg class="w-4 h-4 ml-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                            <div
                                v-if="showWeekDropdown"
                                class="absolute z-50 mt-1 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"
                            >
                                <div class="sticky top-0 bg-gray-50 border-b border-gray-200 px-3 py-2 flex gap-2">
                                    <button
                                        type="button"
                                        @click="selectAllWeeks"
                                        class="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                                    >
                                        Tout sélectionner
                                    </button>
                                    <span class="text-gray-300">|</span>
                                    <button
                                        type="button"
                                        @click="clearAllWeeks"
                                        class="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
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
                                        @change="toggleWeek(week.id)"
                                        class="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 mr-2"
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
                        <label for="promotion-select" class="text-sm font-medium text-gray-700 whitespace-nowrap">Promotion :</label>
                        <select
                            id="promotion-select"
                            v-model="promotionId"
                            @change="handleFilterChange"
                            class="block w-full md:w-48 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        >
                            <option value="">Toutes</option>
                            <option v-for="promotion in promotions" :key="promotion.id" :value="promotion.id">
                                {{ promotion.name }}
                            </option>
                        </select>
                    </div>
                    <button
                        type="button"
                        class="export-button"
                        :disabled="exporting"
                        @click="exportCsv"
                    >
                        <span v-if="!exporting">Exporter en CSV</span>
                        <span v-else>Export en cours…</span>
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
