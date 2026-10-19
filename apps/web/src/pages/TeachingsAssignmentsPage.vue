<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import type {
  CourseType,
  Teacher as ApiTeacher,
  TeacherTeachingAssignment,
  Teaching as ApiTeaching,
} from '@unilim-edt/shared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import Icon from '@/ui/Icon.vue';
import IconButton from '@/ui/IconButton.vue';
import { api, errorMessage } from '@/api/client';
import { useYearsStore } from '@/stores/yearsStore';
import { usePromotionService } from '@/services/groups/promotionService';
import type { Promotion } from '@/types/models/groups';

const yearsStore = useYearsStore();
const promotionService = usePromotionService();

// État principal
const loading = ref(false);
const error = ref<string | null>(null);

const promotions = ref<Promotion[]>([]);
const teachings = ref<ApiTeaching[]>([]);
const teachers = ref<ApiTeacher[]>([]);
const assignments = ref<TeacherTeachingAssignment[]>([]);

// Filtres
const selectedPromotionId = ref<number | 'all'>('all');
const selectedPeriodId = ref<number | 'all'>('all');
const searchQuery = ref('');

// Suivi des sauvegardes par enseignement
const savingTeachingIds = ref<Set<number>>(new Set());
const savedNoticeTeachingIds = ref<Set<number>>(new Set());

// Chargement des données pour l'année courante
async function loadData() {
  const yearId = yearsStore.selectedYearId;
  if (!yearId) return;

  loading.value = true;
  error.value = null;
  try {
    const [promosData, teachingsRes, teachersRes, assignmentsRes] = await Promise.all([
      promotionService.getPromotions(yearId),
      api.get<ApiTeaching[]>(`/years/${yearId}/teachings`),
      api.get<ApiTeacher[]>(`/years/${yearId}/teachers`),
      api.get<TeacherTeachingAssignment[]>(`/years/${yearId}/teacher-teachings`),
    ]);

    promotions.value = promosData;
    teachings.value = teachingsRes.data;
    teachers.value = teachersRes.data.sort((a, b) =>
      a.lastName.localeCompare(b.lastName, 'fr', { sensitivity: 'base' }),
    );
    assignments.value = assignmentsRes.data;

    // Sélectionne par défaut la 1ère promotion si disponible
    if (selectedPromotionId.value === 'all' && promosData.length > 0) {
      selectedPromotionId.value = promosData[0]?.id ?? 'all';
    }
  } catch (err) {
    error.value = errorMessage(err);
  } finally {
    loading.value = false;
  }
}

// Recharger dès que l'année change
watch(
  () => yearsStore.selectedYearId,
  () => {
    void loadData();
  },
);

onMounted(() => {
  void loadData();
});

// Périodes disponibles selon la promotion sélectionnée
const availablePeriods = computed(() => {
  if (selectedPromotionId.value === 'all') {
    // Collecter toutes les périodes distinctes de tous les enseignements
    const periodMap = new Map<number, string>();
    for (const t of teachings.value) {
      if (t.periodId) {
        periodMap.set(t.periodId, `Semestre ${t.periodId}`);
      }
    }
    return Array.from(periodMap.entries()).map(([id, name]) => ({ id, name }));
  }

  const promo = promotions.value.find((p) => p.id === selectedPromotionId.value);
  if (!promo || !promo.semesters) return [];
  return promo.semesters.map((s) => ({
    id: s.id,
    name: `Semestre ${s.semester_number}`,
  }));
});

// Enseignements filtrés par promotion, période et recherche
const filteredTeachings = computed(() => {
  let list = teachings.value;

  // Filtrage par promotion (via les périodes de la promotion)
  if (selectedPromotionId.value !== 'all') {
    const promo = promotions.value.find((p) => p.id === selectedPromotionId.value);
    if (promo && promo.semesters && promo.semesters.length > 0) {
      const allowedPeriodIds = new Set(promo.semesters.map((s) => s.id));
      list = list.filter((t) => t.periodId === null || allowedPeriodIds.has(t.periodId));
    }
  }

  // Filtrage par période
  if (selectedPeriodId.value !== 'all') {
    list = list.filter((t) => t.periodId === selectedPeriodId.value);
  }

  // Filtrage par recherche
  const query = searchQuery.value.trim().toLowerCase();
  if (query) {
    list = list.filter(
      (t) => t.apogeeCode.toLowerCase().includes(query) || t.title.toLowerCase().includes(query),
    );
  }

  return list;
});

// Map des affectations par teachingId -> Map de teacherId -> Set<CourseType>
type TeacherTypeMap = Map<number, { teacher: ApiTeacher; types: Set<CourseType> }>;

const assignmentsByTeaching = computed<Map<number, TeacherTypeMap>>(() => {
  const map = new Map<number, TeacherTypeMap>();
  const teacherLookup = new Map<number, ApiTeacher>(teachers.value.map((t) => [t.id, t]));

  for (const a of assignments.value) {
    let teachingMap = map.get(a.teachingId);
    if (!teachingMap) {
      teachingMap = new Map();
      map.set(a.teachingId, teachingMap);
    }

    let teacherEntry = teachingMap.get(a.teacherId);
    if (!teacherEntry) {
      const fullTeacher: ApiTeacher = teacherLookup.get(a.teacherId) ?? {
        id: a.teacherId,
        yearId: yearsStore.selectedYearId ?? 0,
        userId: a.teacher?.userId ?? 0,
        acronym: a.teacher?.acronym ?? '',
        firstName: a.teacher?.firstName ?? '',
        lastName: a.teacher?.lastName ?? '',
        status: null,
      };
      teacherEntry = { teacher: fullTeacher, types: new Set() };
      teachingMap.set(a.teacherId, teacherEntry);
    }
    teacherEntry.types.add(a.courseType);
  }
  return map;
});

// Enseignants associés pour un enseignement donné
function getTeachersForTeaching(
  teachingId: number,
): Array<{ teacher: ApiTeacher; types: Set<CourseType> }> {
  const teachingMap = assignmentsByTeaching.value.get(teachingId);
  if (!teachingMap) return [];
  return Array.from(teachingMap.values()).sort((a, b) =>
    a.teacher.lastName.localeCompare(b.teacher.lastName, 'fr', { sensitivity: 'base' }),
  );
}

// Enseignants encore disponibles pour être ajoutés à un enseignement
function getAvailableTeachersForTeaching(teachingId: number): ApiTeacher[] {
  const teachingMap = assignmentsByTeaching.value.get(teachingId);
  if (!teachingMap) return teachers.value;
  return teachers.value.filter((t) => !teachingMap.has(t.id));
}

// Sauvegarde des affectations d'un enseignement auprès de l'API
async function saveTeachingAssignments(
  teachingId: number,
  newAssignmentsMap: Map<number, Set<CourseType>>,
) {
  savingTeachingIds.value.add(teachingId);
  try {
    const payload = Array.from(newAssignmentsMap.entries()).flatMap(([teacherId, types]) =>
      Array.from(types).map((courseType) => ({
        teacherId,
        courseType,
        hours: null,
      })),
    );

    const res = await api.put<TeacherTeachingAssignment[]>(`/teachings/${teachingId}/teachers`, {
      assignments: payload,
    });

    // Mettre à jour les affectations locales pour cet enseignement
    assignments.value = assignments.value
      .filter((a) => a.teachingId !== teachingId)
      .concat(res.data);

    // Déclencher le feedback visuel temporaire
    savedNoticeTeachingIds.value.add(teachingId);
    setTimeout(() => {
      savedNoticeTeachingIds.value.delete(teachingId);
    }, 2000);
  } catch (err) {
    alert(`Erreur lors de la sauvegarde : ${errorMessage(err)}`);
    // Recharger pour resynchroniser
    void loadData();
  } finally {
    savingTeachingIds.value.delete(teachingId);
  }
}

// Basculer un type de cours (CM, TD, TP) pour un enseignant sur un enseignement
function toggleCourseType(teachingId: number, teacherId: number, courseType: CourseType) {
  const currentTeachingMap = assignmentsByTeaching.value.get(teachingId);
  const newMap = new Map<number, Set<CourseType>>();

  if (currentTeachingMap) {
    for (const [tId, data] of currentTeachingMap.entries()) {
      newMap.set(tId, new Set(data.types));
    }
  }

  let teacherTypes = newMap.get(teacherId);
  if (!teacherTypes) {
    teacherTypes = new Set();
    newMap.set(teacherId, teacherTypes);
  }

  if (teacherTypes.has(courseType)) {
    teacherTypes.delete(courseType);
    if (teacherTypes.size === 0) {
      newMap.delete(teacherId);
    }
  } else {
    teacherTypes.add(courseType);
  }

  void saveTeachingAssignments(teachingId, newMap);
}

// Basculer « Cours complet » (CM + TD + TP)
function toggleFullCourse(teaching: ApiTeaching, teacherId: number) {
  const currentTeachingMap = assignmentsByTeaching.value.get(teaching.id);
  const newMap = new Map<number, Set<CourseType>>();

  if (currentTeachingMap) {
    for (const [tId, data] of currentTeachingMap.entries()) {
      newMap.set(tId, new Set(data.types));
    }
  }

  const teacherTypes = newMap.get(teacherId) ?? new Set<CourseType>();
  const allTypes: CourseType[] = ['CM', 'TD', 'TP'];
  const hasAll = allTypes.every((t) => teacherTypes.has(t));

  if (hasAll) {
    // Tout décocher -> retirer l'enseignant
    newMap.delete(teacherId);
  } else {
    // Tout cocher
    newMap.set(teacherId, new Set(allTypes));
  }

  void saveTeachingAssignments(teaching.id, newMap);
}

// Retirer complètement un enseignant d'un enseignement
function removeTeacherFromTeaching(teachingId: number, teacherId: number) {
  const currentTeachingMap = assignmentsByTeaching.value.get(teachingId);
  if (!currentTeachingMap) return;

  const newMap = new Map<number, Set<CourseType>>();
  for (const [tId, data] of currentTeachingMap.entries()) {
    if (tId !== teacherId) {
      newMap.set(tId, new Set(data.types));
    }
  }

  void saveTeachingAssignments(teachingId, newMap);
}

// Ajouter un enseignant à un enseignement (par défaut cours complet CM, TD, TP)
function addTeacherToTeaching(teaching: ApiTeaching, event: Event) {
  const select = event.target as HTMLSelectElement;
  const teacherId = Number(select.value);
  if (!teacherId || isNaN(teacherId)) return;

  const currentTeachingMap = assignmentsByTeaching.value.get(teaching.id);
  const newMap = new Map<number, Set<CourseType>>();

  if (currentTeachingMap) {
    for (const [tId, data] of currentTeachingMap.entries()) {
      newMap.set(tId, new Set(data.types));
    }
  }

  // Affectation par défaut au cours complet (CM, TD, TP)
  newMap.set(teacherId, new Set<CourseType>(['CM', 'TD', 'TP']));

  // Réinitialiser le select
  select.value = '';

  void saveTeachingAssignments(teaching.id, newMap);
}

// Basculer le besoin en ordinateurs pour un enseignement et un type de cours
async function toggleComputersRequirement(teaching: ApiTeaching, type: 'CM' | 'TD' | 'TP') {
  savingTeachingIds.value.add(teaching.id);
  const field =
    type === 'CM'
      ? 'cmRequiresComputers'
      : type === 'TD'
        ? 'tdRequiresComputers'
        : 'tpRequiresComputers';
  const newValue = !teaching[field];

  try {
    const res = await api.patch<ApiTeaching>(`/teachings/${teaching.id}`, {
      [field]: newValue,
    });

    const index = teachings.value.findIndex((t) => t.id === teaching.id);
    if (index !== -1) {
      teachings.value[index] = res.data;
    }

    savedNoticeTeachingIds.value.add(teaching.id);
    setTimeout(() => {
      savedNoticeTeachingIds.value.delete(teaching.id);
    }, 2000);
  } catch (err) {
    alert(`Erreur lors de la mise à jour des besoins informatiques : ${errorMessage(err)}`);
  } finally {
    savingTeachingIds.value.delete(teaching.id);
  }
}

// Libellé de période
function getPeriodLabel(periodId: number | null): string {
  if (periodId === null) return 'Annuel';
  const found = availablePeriods.value.find((p) => p.id === periodId);
  return found ? found.name : `S${periodId}`;
}
</script>

<template>
  <AdminLayout>
    <div class="container mx-auto px-2 sm:px-6 py-4 flex flex-col gap-6">
      <!-- En-tête de la page -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Affectations des Enseignements
          </h1>
          <p class="text-sm text-slate-500 mt-1">
            Associez un ou plusieurs enseignants aux ressources pédagogiques par type d'enseignement
            (CM, TD, TP).
          </p>
        </div>

        <!-- Recherche rapide -->
        <div class="relative w-full md:w-80">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Rechercher (code ou intitulé)..."
            class="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
          />
          <div
            class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400"
          >
            <Icon name="Search" :size="18" />
          </div>
          <button
            v-if="searchQuery"
            type="button"
            class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
            @click="searchQuery = ''"
          >
            <Icon name="X" :size="16" />
          </button>
        </div>
      </div>

      <!-- Filtres : Promotions et Périodes -->
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col gap-4">
        <!-- Onglets des promotions -->
        <div class="flex flex-col sm:flex-row sm:items-center gap-2">
          <span
            class="text-xs font-semibold uppercase tracking-wider text-slate-400 sm:w-28 flex-shrink-0"
          >
            Promotion :
          </span>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="px-3.5 py-1.5 rounded-xl text-sm transition cursor-pointer"
              :class="
                selectedPromotionId === 'all'
                  ? 'bg-pink-100 text-pink-900 border border-pink-300 font-bold shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 font-medium'
              "
              @click="selectedPromotionId = 'all'"
            >
              Toutes ({{ teachings.length }})
            </button>
            <button
              v-for="promo in promotions"
              :key="promo.id"
              type="button"
              class="px-3.5 py-1.5 rounded-xl text-sm transition cursor-pointer"
              :class="
                selectedPromotionId === promo.id
                  ? 'bg-pink-100 text-pink-900 border border-pink-300 font-bold shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 font-medium'
              "
              @click="selectedPromotionId = promo.id"
            >
              {{ promo.name }}
            </button>
          </div>
        </div>

        <!-- Filtre secondaire : Périodes/Semestres -->
        <div
          v-if="availablePeriods.length > 1"
          class="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-100"
        >
          <span
            class="text-xs font-semibold uppercase tracking-wider text-slate-400 sm:w-28 flex-shrink-0"
          >
            Semestre :
          </span>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="px-3 py-1 rounded-lg text-xs transition cursor-pointer"
              :class="
                selectedPeriodId === 'all'
                  ? 'bg-pink-100 text-pink-900 border border-pink-300 font-bold'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200 font-medium'
              "
              @click="selectedPeriodId = 'all'"
            >
              Tous
            </button>
            <button
              v-for="period in availablePeriods"
              :key="period.id"
              type="button"
              class="px-3 py-1 rounded-lg text-xs transition cursor-pointer"
              :class="
                selectedPeriodId === period.id
                  ? 'bg-pink-100 text-pink-900 border border-pink-300 font-bold'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200 font-medium'
              "
              @click="selectedPeriodId = period.id"
            >
              {{ period.name }}
            </button>
          </div>
        </div>
      </div>

      <!-- État de chargement / Erreur -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-16 gap-3">
        <div
          class="w-10 h-10 border-4 border-slate-300 border-t-pink-500 rounded-full animate-spin"
        ></div>
        <p class="text-slate-500 text-sm">Chargement des enseignements et des affectations…</p>
      </div>

      <div
        v-else-if="error"
        class="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center gap-3"
      >
        <Icon name="AlertCircle" :size="20" class="flex-shrink-0" />
        <span>{{ error }}</span>
      </div>

      <!-- Aucun résultat -->
      <div
        v-else-if="filteredTeachings.length === 0"
        class="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center flex flex-col items-center justify-center gap-3"
      >
        <div
          class="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center"
        >
          <Icon name="BookOpen" :size="24" />
        </div>
        <h3 class="text-base font-semibold text-slate-800">Aucun enseignement trouvé</h3>
        <p class="text-sm text-slate-500 max-w-md">
          Aucun module ne correspond aux filtres actuels pour cette promotion et cette année.
        </p>
      </div>

      <!-- Grille des cartes d'enseignements -->
      <div v-else class="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div
          v-for="teaching in filteredTeachings"
          :key="teaching.id"
          class="bg-white rounded-2xl shadow-sm border border-slate-200 hover:border-slate-300 transition-all flex flex-col justify-between overflow-hidden relative"
        >
          <!-- Indicateur de sauvegarde / succès -->
          <div
            v-if="savingTeachingIds.has(teaching.id)"
            class="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded-full shadow-xs"
          >
            <div
              class="w-3 h-3 border-2 border-slate-600 border-t-transparent rounded-full animate-spin"
            ></div>
            <span>Enregistrement…</span>
          </div>
          <div
            v-else-if="savedNoticeTeachingIds.has(teaching.id)"
            class="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-full shadow-xs transition-opacity border border-emerald-200"
          >
            <Icon name="Check" :size="14" />
            <span>Enregistré</span>
          </div>

          <!-- Section En-tête de la carte -->
          <div class="p-5 pb-3">
            <div class="flex items-start gap-3">
              <div class="flex-1 min-w-0 pr-24">
                <h2 class="text-base font-bold text-slate-900 leading-snug line-clamp-2">
                  {{ teaching.title }}
                </h2>
                <div class="flex items-center gap-2 mt-1.5 text-xs text-slate-500">
                  <span class="inline-flex items-center gap-1">
                    <Icon name="Calendar" :size="13" class="text-slate-400" />
                    {{ getPeriodLabel(teaching.periodId) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Volumes du Programme National (PN) selon la DA (CM=#ffff0c, TD=#ffbbb4, TP=#b4ffff) -->
            <div class="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span class="text-xs font-medium text-slate-400">Volumes PN :</span>
              <span
                v-if="teaching.cm.initial > 0"
                class="px-2 py-0.5 text-xs font-semibold rounded-md border border-yellow-400 text-slate-900 shadow-2xs"
                style="background-color: #ffff0c"
              >
                CM : {{ teaching.cm.initial }}h
              </span>
              <span
                v-if="teaching.td.initial > 0"
                class="px-2 py-0.5 text-xs font-semibold rounded-md border border-red-300 text-slate-900 shadow-2xs"
                style="background-color: #ffbbb4"
              >
                TD : {{ teaching.td.initial }}h
              </span>
              <span
                v-if="teaching.tp.initial > 0"
                class="px-2 py-0.5 text-xs font-semibold rounded-md border border-cyan-300 text-slate-900 shadow-2xs"
                style="background-color: #b4ffff"
              >
                TP : {{ teaching.tp.initial }}h
              </span>
            </div>

            <!-- Besoins en ordinateurs (≥ 1 PC / 2 étudiants) -->
            <div
              class="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2"
            >
              <div class="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Icon name="Laptop" :size="15" class="text-slate-400" />
                <span>Besoins en PC (≥ 1 PC / 2 étud.) :</span>
              </div>
              <div class="flex items-center gap-1.5">
                <!-- Toggle CM -->
                <button
                  type="button"
                  class="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer select-none"
                  :class="
                    teaching.cmRequiresComputers
                      ? 'border-yellow-400 text-slate-800 shadow-xs'
                      : 'bg-gray-100 border-gray-200 text-gray-400 hover:bg-gray-200/70 hover:border-gray-300'
                  "
                  :style="teaching.cmRequiresComputers ? { backgroundColor: '#FFFF0C' } : {}"
                  :title="
                    teaching.cmRequiresComputers
                      ? 'Ordinateurs requis en CM (cliquer pour désactiver)'
                      : 'Aucun ordinateur requis en CM (cliquer pour activer)'
                  "
                  @click="toggleComputersRequirement(teaching, 'CM')"
                >
                  <Icon
                    :name="teaching.cmRequiresComputers ? 'Check' : 'X'"
                    :size="11"
                    :stroke-width="2.5"
                  />
                  <span>CM</span>
                </button>

                <!-- Toggle TD -->
                <button
                  type="button"
                  class="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer select-none"
                  :class="
                    teaching.tdRequiresComputers
                      ? 'border-red-300 text-slate-800 shadow-xs'
                      : 'bg-gray-100 border-gray-200 text-gray-400 hover:bg-gray-200/70 hover:border-gray-300'
                  "
                  :style="teaching.tdRequiresComputers ? { backgroundColor: '#FFBBB4' } : {}"
                  :title="
                    teaching.tdRequiresComputers
                      ? 'Ordinateurs requis en TD (cliquer pour désactiver)'
                      : 'Aucun ordinateur requis en TD (cliquer pour activer)'
                  "
                  @click="toggleComputersRequirement(teaching, 'TD')"
                >
                  <Icon
                    :name="teaching.tdRequiresComputers ? 'Check' : 'X'"
                    :size="11"
                    :stroke-width="2.5"
                  />
                  <span>TD</span>
                </button>

                <!-- Toggle TP (actif par défaut) -->
                <button
                  type="button"
                  class="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer select-none"
                  :class="
                    teaching.tpRequiresComputers
                      ? 'border-cyan-300 text-slate-800 shadow-xs'
                      : 'bg-gray-100 border-gray-200 text-gray-400 hover:bg-gray-200/70 hover:border-gray-300'
                  "
                  :style="teaching.tpRequiresComputers ? { backgroundColor: '#B4FFFF' } : {}"
                  :title="
                    teaching.tpRequiresComputers
                      ? 'Ordinateurs requis en TP (cliquer pour désactiver)'
                      : 'Aucun ordinateur requis en TP (cliquer pour activer)'
                  "
                  @click="toggleComputersRequirement(teaching, 'TP')"
                >
                  <Icon
                    :name="teaching.tpRequiresComputers ? 'Check' : 'X'"
                    :size="11"
                    :stroke-width="2.5"
                  />
                  <span>TP</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Section Enseignants associés & Configuration des types -->
          <div
            class="px-5 py-3 bg-slate-50/60 border-t border-slate-100 flex-1 flex flex-col gap-2.5"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-500">
                Enseignants associés ({{ getTeachersForTeaching(teaching.id).length }}) :
              </span>
            </div>

            <!-- Si aucun enseignant -->
            <div
              v-if="getTeachersForTeaching(teaching.id).length === 0"
              class="py-4 text-center text-xs text-slate-400 italic bg-white/70 rounded-xl border border-dashed border-slate-200"
            >
              Aucun enseignant associé. Sélectionnez un enseignant ci-dessous.
            </div>

            <!-- Liste des enseignants affectés -->
            <div v-else class="flex flex-col gap-2.5">
              <div
                v-for="entry in getTeachersForTeaching(teaching.id)"
                :key="entry.teacher.id"
                class="bg-white rounded-xl p-3 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <!-- Infos prof -->
                <div class="flex items-center gap-2.5 min-w-0">
                  <div
                    class="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center flex-shrink-0 border border-slate-200"
                  >
                    {{ entry.teacher.acronym }}
                  </div>
                  <div class="min-w-0">
                    <div class="text-sm font-semibold text-slate-900 truncate">
                      {{ entry.teacher.firstName }} {{ entry.teacher.lastName }}
                    </div>
                  </div>
                </div>

                <!-- Boutons de sélection CM, TD, TP selon les couleurs de la DA -->
                <div class="flex items-center gap-2 flex-wrap self-end md:self-auto">
                  <!-- Bouton CM (Jaune pastel #FFFF0C) -->
                  <button
                    type="button"
                    class="group inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer select-none"
                    :class="
                      entry.types.has('CM')
                        ? 'border-yellow-400 text-slate-800 shadow-xs'
                        : 'bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200/70 hover:border-gray-300'
                    "
                    :style="entry.types.has('CM') ? { backgroundColor: '#FFFF0C' } : {}"
                    title="Associer au Cours Magistral (CM)"
                    @click="toggleCourseType(teaching.id, entry.teacher.id, 'CM')"
                  >
                    <div
                      class="w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors"
                      :class="
                        entry.types.has('CM')
                          ? 'border-slate-500 bg-white text-slate-800'
                          : 'border-gray-300 bg-white group-hover:border-gray-400'
                      "
                    >
                      <Icon
                        v-if="entry.types.has('CM')"
                        name="Check"
                        :size="10"
                        :stroke-width="3"
                      />
                    </div>
                    <span>CM</span>
                  </button>

                  <!-- Bouton TD (Rose saumon pastel #FFBBB4) -->
                  <button
                    type="button"
                    class="group inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer select-none"
                    :class="
                      entry.types.has('TD')
                        ? 'border-red-300 text-slate-800 shadow-xs'
                        : 'bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200/70 hover:border-gray-300'
                    "
                    :style="entry.types.has('TD') ? { backgroundColor: '#FFBBB4' } : {}"
                    title="Associer aux Travaux Dirigés (TD)"
                    @click="toggleCourseType(teaching.id, entry.teacher.id, 'TD')"
                  >
                    <div
                      class="w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors"
                      :class="
                        entry.types.has('TD')
                          ? 'border-slate-500 bg-white text-slate-800'
                          : 'border-gray-300 bg-white group-hover:border-gray-400'
                      "
                    >
                      <Icon
                        v-if="entry.types.has('TD')"
                        name="Check"
                        :size="10"
                        :stroke-width="3"
                      />
                    </div>
                    <span>TD</span>
                  </button>

                  <!-- Bouton TP (Cyan pastel #B4FFFF) -->
                  <button
                    type="button"
                    class="group inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer select-none"
                    :class="
                      entry.types.has('TP')
                        ? 'border-cyan-300 text-slate-800 shadow-xs'
                        : 'bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200/70 hover:border-gray-300'
                    "
                    :style="entry.types.has('TP') ? { backgroundColor: '#B4FFFF' } : {}"
                    title="Associer aux Travaux Pratiques (TP)"
                    @click="toggleCourseType(teaching.id, entry.teacher.id, 'TP')"
                  >
                    <div
                      class="w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors"
                      :class="
                        entry.types.has('TP')
                          ? 'border-slate-500 bg-white text-slate-800'
                          : 'border-gray-300 bg-white group-hover:border-gray-400'
                      "
                    >
                      <Icon
                        v-if="entry.types.has('TP')"
                        name="Check"
                        :size="10"
                        :stroke-width="3"
                      />
                    </div>
                    <span>TP</span>
                  </button>

                  <!-- Bouton Tout cocher / Tout décocher -->
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer border"
                    :class="
                      entry.types.has('CM') && entry.types.has('TD') && entry.types.has('TP')
                        ? 'bg-slate-200 border-slate-300 text-slate-800 font-bold shadow-xs'
                        : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200/70 hover:border-gray-300'
                    "
                    title="Associer à l'ensemble du cours (CM + TD + TP)"
                    @click="toggleFullCourse(teaching, entry.teacher.id)"
                  >
                    <Icon name="CheckCheck" :size="13" />
                    <span>Tout</span>
                  </button>

                  <!-- Bouton retirer via IconButton DA (#FF3B30) -->
                  <IconButton
                    icon-class="Trash"
                    bg-color="#FF3B30"
                    icon-color="white"
                    small
                    tooltip="Retirer de la matière"
                    @click="removeTeacherFromTeaching(teaching.id, entry.teacher.id)"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Barre inférieure : Ajouter un enseignant -->
          <div
            class="p-3 bg-white border-t border-slate-100 flex items-center justify-between gap-3"
          >
            <div class="flex-1 min-w-0">
              <select
                class="w-full text-xs py-2 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-pink-300 focus:border-pink-400 transition cursor-pointer"
                @change="addTeacherToTeaching(teaching, $event)"
              >
                <option value="">+ Ajouter un enseignant à cette matière…</option>
                <option
                  v-for="teacher in getAvailableTeachersForTeaching(teaching.id)"
                  :key="teacher.id"
                  :value="teacher.id"
                >
                  {{ teacher.lastName }} {{ teacher.firstName }} ({{ teacher.acronym }})
                </option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  </AdminLayout>
</template>
