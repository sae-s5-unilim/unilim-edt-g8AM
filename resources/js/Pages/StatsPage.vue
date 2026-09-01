<script setup lang="ts">
import { computed, ref } from 'vue';
import { Head, router } from '@inertiajs/vue3';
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

const props = defineProps<{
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
}>();

const selectedWeekIds = ref<number[]>(props.selectedWeeks || []);
const promotionId = ref(props.selectedPromotion || '');
const showWeekDropdown = ref(false);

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
    router.get('/stats', { 
        weeks: selectedWeekIds.value.length > 0 ? selectedWeekIds.value : undefined,
        promotion: promotionId.value 
    }, { 
        preserveState: true, 
        preserveScroll: true 
    });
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

</script>

<template>
    <Head title="Statistiques" />

    <MainLayout>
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
