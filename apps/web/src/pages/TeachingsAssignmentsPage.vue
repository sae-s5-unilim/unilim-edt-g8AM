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
import { api, errorMessage } from '@/api/client';
import { themeColors } from '@/css/theme';
import { useYearsStore } from '@/stores/yearsStore';
import { usePromotionService } from '@/services/groups/promotionService';
import type { Promotion } from '@/types/models/groups';
import { compareTeachingTitles } from '@/features/teachings/sortTeachings';
import { teachingPeriodIds, WHOLE_YEAR } from '@/features/teachings/teachingPeriods';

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

// Suivi des sauvegardes (besoins en PC)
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

  // Filtrage par promotion : la sienne pour un enseignement sur toute l'année, sinon via les
  // périodes de la promotion
  if (selectedPromotionId.value !== 'all') {
    const promo = promotions.value.find((p) => p.id === selectedPromotionId.value);
    if (promo) {
      const allowedPeriodIds = new Set((promo.semesters ?? []).map((s) => s.id));
      list = list.filter((t) =>
        t.promotionId === null
          ? t.periodId === null || allowedPeriodIds.size === 0 || allowedPeriodIds.has(t.periodId)
          : t.promotionId === promo.id,
      );
    }
  }

  // Filtrage par période : un enseignement sur toute l'année est dans chaque période de sa promotion
  if (selectedPeriodId.value !== 'all') {
    const periodId = selectedPeriodId.value;
    list = list.filter((t) =>
      teachingPeriodIds(
        { semester: t.periodId, trimester: null, promotion_id: t.promotionId },
        promotions.value,
      ).includes(periodId),
    );
  }

  // Filtrage par recherche
  const query = searchQuery.value.trim().toLowerCase();
  if (query) {
    list = list.filter(
      (t) => t.apogeeCode.toLowerCase().includes(query) || t.title.toLowerCase().includes(query),
    );
  }

  // Même ordre que les autres listes d'enseignements.
  return [...list].sort((a, b) => compareTeachingTitles(a.title, b.title));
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
        category: null,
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

// Autoriser ou non qu'un cours de cet enseignement ait lieu sans enseignant (SAÉ, Portfolio)
async function toggleAutonomy(teaching: ApiTeaching) {
  savingTeachingIds.value.add(teaching.id);
  try {
    const res = await api.patch<ApiTeaching>(`/teachings/${teaching.id}`, {
      allowsAutonomy: !teaching.allowsAutonomy,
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
    alert(`Erreur lors de la mise à jour de l’autonomie : ${errorMessage(err)}`);
  } finally {
    savingTeachingIds.value.delete(teaching.id);
  }
}

// Libellé de période : « Toute l'année · BUT1 » pour un enseignement sur toute l'année
function getPeriodLabel(teaching: ApiTeaching): string {
  if (teaching.promotionId !== null) {
    const promotion = promotions.value.find((p) => p.id === teaching.promotionId);
    return promotion ? `${WHOLE_YEAR} · ${promotion.name}` : WHOLE_YEAR;
  }
  if (teaching.periodId === null) return 'Annuel';
  const found = availablePeriods.value.find((p) => p.id === teaching.periodId);
  return found ? found.name : `S${teaching.periodId}`;
}
</script>

<template>
  <AdminLayout>
    <div class="container mx-auto px-2 sm:px-6 py-4 flex flex-col gap-6">
      <!-- En-tête de la page -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 class="page-title">Affectations des enseignements</h1>
          <p class="text-sm text-ink-muted mt-1">
            Visualisation des enseignants et de leurs types d'intervention (CM, TD, TP) par
            ressource, extraits de l'emploi du temps prévisionnel.
          </p>
        </div>

        <!-- Recherche rapide -->
        <div class="relative w-full md:w-80">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Rechercher (code ou intitulé)..."
            aria-label="Rechercher un enseignement (code ou intitulé)"
            class="w-full pl-10 pr-10 py-2 bg-white border border-slate-300 rounded-ctl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition"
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
            aria-label="Effacer la recherche"
            @click="searchQuery = ''"
          >
            <Icon name="X" :size="16" />
          </button>
        </div>
      </div>

      <!-- Filtres : Promotions et Périodes -->
      <div class="card p-4 flex flex-col gap-4">
        <!-- Onglets des promotions -->
        <div class="flex flex-col sm:flex-row sm:items-center gap-2">
          <span
            class="text-xs font-semibold uppercase tracking-wider text-ink-muted sm:w-28 flex-shrink-0"
          >
            Promotion :
          </span>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="px-3.5 py-1.5 rounded-xl text-sm transition cursor-pointer"
              :class="
                selectedPromotionId === 'all'
                  ? 'bg-brand-tint text-ink border border-brand-line font-bold'
                  : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 font-medium'
              "
              :aria-pressed="selectedPromotionId === 'all'"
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
                  ? 'bg-brand-tint text-ink border border-brand-line font-bold'
                  : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 font-medium'
              "
              :aria-pressed="selectedPromotionId === promo.id"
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
            class="text-xs font-semibold uppercase tracking-wider text-ink-muted sm:w-28 flex-shrink-0"
          >
            Semestre :
          </span>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="px-3 py-1 rounded-lg text-xs transition cursor-pointer"
              :class="
                selectedPeriodId === 'all'
                  ? 'bg-brand-tint text-ink border border-brand-line font-bold'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200 font-medium'
              "
              :aria-pressed="selectedPeriodId === 'all'"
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
                  ? 'bg-brand-tint text-ink border border-brand-line font-bold'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200 font-medium'
              "
              :aria-pressed="selectedPeriodId === period.id"
              @click="selectedPeriodId = period.id"
            >
              {{ period.name }}
            </button>
          </div>
        </div>
      </div>

      <p v-if="!loading && !error" class="-mt-2 text-sm text-ink-muted" aria-live="polite">
        {{ filteredTeachings.length }} enseignement{{ filteredTeachings.length > 1 ? 's' : '' }}
      </p>

      <!-- État de chargement / Erreur -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-16 gap-3">
        <div
          class="w-10 h-10 border-4 border-slate-300 border-t-brand-ink rounded-full animate-spin"
        ></div>
        <p class="text-slate-500 text-sm">Chargement des enseignements et des affectations…</p>
      </div>

      <div v-else-if="error" class="banner-error flex flex-wrap items-center gap-3" role="alert">
        <Icon name="AlertCircle" :size="20" class="flex-shrink-0" />
        <span class="flex-1">{{ error }}</span>
        <button type="button" class="btn btn-sm" @click="loadData">Réessayer</button>
      </div>

      <!-- Aucun résultat -->
      <div v-else-if="filteredTeachings.length === 0" class="state-empty p-12">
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
          class="card hover:border-slate-300 transition-all flex flex-col justify-between overflow-hidden relative"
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
                <h2 class="text-base font-bold text-ink leading-snug line-clamp-2">
                  {{ teaching.title }}
                </h2>
                <div class="flex items-center gap-2 mt-1.5 text-xs text-slate-500">
                  <span class="inline-flex items-center gap-1">
                    <Icon name="Calendar" :size="13" class="text-slate-400" />
                    {{ getPeriodLabel(teaching) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Volumes du Programme National (PN) selon la DA (CM=#ffff0c, TD=#ffbbb4, TP=#b4ffff) -->
            <div class="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span class="text-xs font-medium text-ink-muted">Volumes PN :</span>
              <span v-if="teaching.cm.initial > 0" class="badge-course badge-course-cm">
                CM : {{ teaching.cm.initial }}h
              </span>
              <span v-if="teaching.td.initial > 0" class="badge-course badge-course-td">
                TD : {{ teaching.td.initial }}h
              </span>
              <span v-if="teaching.tp.initial > 0" class="badge-course badge-course-tp">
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
                      : 'bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200/70 hover:border-gray-300'
                  "
                  :style="
                    teaching.cmRequiresComputers ? { backgroundColor: themeColors.course.cm } : {}
                  "
                  :aria-pressed="teaching.cmRequiresComputers"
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
                      : 'bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200/70 hover:border-gray-300'
                  "
                  :style="
                    teaching.tdRequiresComputers ? { backgroundColor: themeColors.course.td } : {}
                  "
                  :aria-pressed="teaching.tdRequiresComputers"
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
                      : 'bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200/70 hover:border-gray-300'
                  "
                  :style="
                    teaching.tpRequiresComputers ? { backgroundColor: themeColors.course.tp } : {}
                  "
                  :aria-pressed="teaching.tpRequiresComputers"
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

            <!-- Autonomie : un cours sans enseignant (ou dont l'enseignant a atteint ses heures)
                 est placé quand même par la génération -->
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Icon name="Users" :size="15" class="text-slate-400" />
                <span>Peut avoir lieu en autonomie :</span>
              </div>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer select-none"
                :class="
                  teaching.allowsAutonomy
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-800 shadow-xs'
                    : 'bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200/70 hover:border-gray-300'
                "
                :title="
                  teaching.allowsAutonomy
                    ? 'Sans enseignant disponible, la génération place le cours en autonomie (cliquer pour désactiver)'
                    : 'Un cours sans enseignant reste en attente (cliquer pour autoriser l’autonomie)'
                "
                :aria-pressed="teaching.allowsAutonomy"
                @click="toggleAutonomy(teaching)"
              >
                <Icon
                  :name="teaching.allowsAutonomy ? 'Check' : 'X'"
                  :size="11"
                  :stroke-width="2.5"
                />
                <span>{{ teaching.allowsAutonomy ? 'Oui' : 'Non' }}</span>
              </button>
            </div>
          </div>

          <!-- Section Enseignants associés issus du prévisionnel -->
          <div
            class="px-5 py-3.5 bg-slate-50/60 border-t border-slate-100 flex-1 flex flex-col gap-2.5"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-500">
                Enseignants prévus ({{ getTeachersForTeaching(teaching.id).length }}) :
              </span>
            </div>

            <!-- Si aucun enseignant -->
            <div
              v-if="getTeachersForTeaching(teaching.id).length === 0"
              class="py-4 text-center text-xs text-ink-muted italic bg-white/70 rounded-ctl border border-dashed border-slate-200"
            >
              Aucun enseignant associé dans l'emploi du temps prévisionnel.
            </div>

            <!-- Liste des enseignants et leurs badges -->
            <div v-else class="flex flex-col gap-2">
              <div
                v-for="entry in getTeachersForTeaching(teaching.id)"
                :key="entry.teacher.id"
                class="bg-white rounded-ctl p-3 border border-slate-200 flex items-center justify-between gap-3"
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

                <!-- Badges des types de cours (CM, TD, TP) -->
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span
                    v-if="entry.types.has('CM')"
                    class="badge-course badge-course-cm select-none"
                    title="Cours Magistral (CM)"
                  >
                    CM
                  </span>
                  <span
                    v-if="entry.types.has('TD')"
                    class="badge-course badge-course-td select-none"
                    title="Travaux Dirigés (TD)"
                  >
                    TD
                  </span>
                  <span
                    v-if="entry.types.has('TP')"
                    class="badge-course badge-course-tp select-none"
                    title="Travaux Pratiques (TP)"
                  >
                    TP
                  </span>
                  <span
                    v-if="entry.types.size === 0"
                    class="px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 border border-slate-200 text-ink-muted italic"
                  >
                    Non renseigné
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </AdminLayout>
</template>
