<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import type { TeacherYearService, YearService } from '@unilim-edt/shared';
import MainLayout from '@/layouts/MainLayout.vue';
import PageMessage from '@/ui/PageMessage.vue';
import { useAuthStore } from '@/stores/authStore';
import { useYearsStore } from '@/stores/yearsStore';
import { useServiceHoursService } from '@/services/serviceHoursService';
import TeacherServiceDrawer from '@/features/service/TeacherServiceDrawer.vue';
import TeacherServiceDetail from '@/features/service/TeacherServiceDetail.vue';
import ServiceWeekReport from '@/features/service/ServiceWeekReport.vue';
import ServiceYearOverview from '@/features/service/ServiceYearOverview.vue';
import {
  categoryFilterOptions,
  categoryLabel,
  formatHours,
  progressPercent,
  serviceTotals,
  teachingCode,
  busyWeekNumbers,
  teachingOptions,
  visibleTeachers,
  type SortKey,
} from '@/features/service/serviceRows';

/**
 * Page Service : où en est chaque enseignant par rapport à son service dû, et sur quelles
 * ressources il intervient. Un clic sur un enseignant ouvre son détail. Le filtre par
 * ressource recharge la page pour cette seule ressource ; le détail garde tout le service.
 */
const auth = useAuthStore();
const yearsStore = useYearsStore();
const serviceHours = useServiceHoursService();

const years = computed(() => yearsStore.years);
const yearId = ref<number | null>(null);
/** Tout le service de l'année : sert au détail et à la liste des ressources. */
const data = ref<YearService | null>(null);
/** Ressource choisie dans le filtre, et le service limité à elle. */
const teachingId = ref<number | null>(null);
const filtered = ref<YearService | null>(null);
const shown = computed(() => (teachingId.value === null ? data.value : filtered.value));
/** Un enseignant connecté ne reçoit que lui-même : la page devient « Mon service ». */
const self = computed(() =>
  data.value?.scope === 'self' ? (data.value.teachers[0] ?? null) : null,
);
const loading = ref(false);
const loadError = ref('');
/** Un lecteur qui n'est pas enseignant de l'année choisie n'a pas de service à voir. */
const accessDenied = ref(false);

const query = ref('');
const categoryId = ref<number | ''>('');
const sortKey = ref<SortKey>('progress');
const sortDirection = ref<1 | -1>(-1);

/** Catégories présentes cette année, pour le filtre. */
const categoryOptions = computed(() => categoryFilterOptions(data.value?.teachers ?? []));

/** Enseignant dont le détail est ouvert, et l'onglet à montrer. */
const selectedId = ref<number | null>(null);
const detailTab = ref<'teachings' | 'weeks'>('teachings');
const selected = computed(
  () => data.value?.teachers.find((t) => t.teacherId === selectedId.value) ?? null,
);
const yearName = computed(() => years.value.find((y) => y.id === yearId.value)?.name ?? '');

/** Vue « Par enseignant » ou compte rendu « Par semaine », et la semaine affichée. */
const view = ref<'teachers' | 'weeks'>('teachers');
const weekNumber = ref(1);
const highlightedWeekId = computed(() =>
  view.value === 'weeks'
    ? (data.value?.weeks.find((w) => w.weekNumber === weekNumber.value)?.weekId ?? null)
    : null,
);
/** À l'ouverture d'une année, la semaine affichée est la première qui a des cours. */
function resetWeek(): void {
  const weeks = data.value?.weeks ?? [];
  if (weeks.some((w) => w.weekNumber === weekNumber.value)) return;
  weekNumber.value = busyWeekNumbers(data.value?.teachers ?? [])[0] ?? weeks[0]?.weekNumber ?? 1;
}

function openDetail(teacherId: number, tab: 'teachings' | 'weeks' = 'teachings'): void {
  detailTab.value = tab;
  selectedId.value = teacherId;
}
async function closeDetail(): Promise<void> {
  const id = selectedId.value;
  selectedId.value = null;
  await nextTick();
  // Le focus revient sur l'enseignant d'où l'on venait.
  document.querySelector<HTMLButtonElement>(`[data-teacher-id="${id}"]`)?.focus();
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    if (!yearsStore.isLoaded || yearsStore.years.length === 0) await yearsStore.fetchYears();
    yearId.value ??= yearsStore.selectedYearId ?? yearsStore.years[0]?.id ?? null;
    if (yearId.value === null) return;
    accessDenied.value =
      auth.user?.role === 'VIEWER' &&
      !(await serviceHours.isTeacherOfYear(yearId.value, auth.user.id));
    if (accessDenied.value) {
      data.value = null;
      loadError.value = '';
      return;
    }
    data.value = await serviceHours.getYearService(yearId.value);
    filtered.value =
      teachingId.value === null
        ? null
        : await serviceHours.getYearService(yearId.value, teachingId.value);
    resetWeek();
    loadError.value = '';
  } catch (error) {
    data.value = null;
    loadError.value = error instanceof Error ? error.message : String(error);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function changeYear(): Promise<void> {
  if (yearId.value !== null) yearsStore.selectYear(yearId.value);
  teachingId.value = null;
  await load();
}

const teachingGroups = computed(() => teachingOptions(data.value?.teachers ?? []));
const teachingTitle = computed(
  () =>
    teachingGroups.value.flatMap((g) => g.options).find((o) => o.teachingId === teachingId.value)
      ?.title ?? '',
);
const teachingPromotions = computed(() =>
  teachingGroups.value
    .filter((g) => g.options.some((o) => o.teachingId === teachingId.value))
    .map((g) => g.promotion),
);
async function chooseTeaching(id: number | null): Promise<void> {
  teachingId.value = id;
  selectedId.value = null;
  await load();
}

const teachers = computed<TeacherYearService[]>(() =>
  visibleTeachers(
    shown.value?.teachers ?? [],
    { query: query.value, categoryId: categoryId.value },
    { key: sortKey.value, direction: sortDirection.value },
  ),
);
const totals = computed(() => serviceTotals(teachers.value));
/** Avec une ressource choisie, l'équivalent TD affiché est celui de la ressource. */
const shownEquivalentTd = computed(() =>
  teachingId.value === null
    ? totals.value.equivalentTd
    : Math.round(teachers.value.reduce((sum, t) => sum + t.hours.equivalentTd, 0) * 10) / 10,
);
/** Une année sans aucun cours placé : rien à montrer, on le dit. */
const noPlacedCourse = computed(
  () => data.value !== null && data.value.teachers.every((t) => t.hours.total === 0),
);
/**
 * Vue « Par enseignant » avec son tableau : la page tient dans la hauteur de l'écran et seul le
 * tableau défile. Les autres vues (« Par semaine », « Mon service ») gardent le défilement de page.
 */
const fitsScreen = computed(
  () => view.value === 'teachers' && data.value !== null && !self.value && !noPlacedCourse.value,
);

function sortBy(key: SortKey): void {
  if (sortKey.value === key) {
    sortDirection.value = sortDirection.value === 1 ? -1 : 1;
  } else {
    sortKey.value = key;
    sortDirection.value = key === 'name' ? 1 : -1;
  }
}
const ariaSort = (key: SortKey): 'ascending' | 'descending' | 'none' =>
  sortKey.value !== key ? 'none' : sortDirection.value === 1 ? 'ascending' : 'descending';

const columns: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'due', label: 'Dû', numeric: true },
  { key: 'CM', label: 'CM', numeric: true },
  { key: 'TD', label: 'TD', numeric: true },
  { key: 'TP', label: 'TP / SAÉ', numeric: true },
  { key: 'equivalentTd', label: 'Éq. TD', numeric: true },
];

const MAX_CHIPS = 3;
const teachingTooltip = (t: TeacherYearService['teachings'][number]): string =>
  `${t.title} · ${formatHours(t.hours.equivalentTd)} h éq. TD`;

function gaugeClass(teacher: TeacherYearService): string {
  const percent = progressPercent(teacher) ?? 0;
  if ((teacher.extraHours ?? 0) > 0) return 'bg-orange-300';
  if (percent >= 95) return 'bg-green-300';
  return 'bg-blue-300';
}
</script>

<template>
  <MainLayout>
    <div :class="['py-2 flex flex-col gap-5', { 'h-full min-h-0': fitsScreen }]">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 flex-shrink-0">
        <h1 class="page-title">
          {{ self || accessDenied ? 'Mon service' : 'Service des enseignants' }}
        </h1>
        <div class="flex flex-wrap items-center gap-3">
          <div
            v-if="!self && !accessDenied"
            class="inline-flex rounded-md border border-gray-300 bg-white p-0.5"
            role="group"
            aria-label="Vue"
          >
            <button
              type="button"
              :aria-pressed="view === 'teachers'"
              :class="[
                'rounded px-3 py-1.5 text-sm font-semibold',
                view === 'teachers' ? 'bg-pink-100 text-gray-900' : 'text-gray-600',
              ]"
              @click="view = 'teachers'"
            >
              Par enseignant
            </button>
            <button
              type="button"
              :aria-pressed="view === 'weeks'"
              :class="[
                'rounded px-3 py-1.5 text-sm font-semibold',
                view === 'weeks' ? 'bg-pink-100 text-gray-900' : 'text-gray-600',
              ]"
              @click="view = 'weeks'"
            >
              Par semaine
            </button>
          </div>
          <div class="flex items-center gap-2">
            <label for="service-year" class="text-sm font-medium text-gray-700 whitespace-nowrap"
              >Année :</label
            >
            <select
              id="service-year"
              v-model="yearId"
              class="block w-full md:w-36 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              @change="changeYear"
            >
              <option v-for="year in years" :key="year.id" :value="year.id">{{ year.name }}</option>
            </select>
          </div>
        </div>
      </div>

      <p v-if="!accessDenied" class="text-sm text-gray-600 flex-shrink-0">
        Calculé à partir des cours placés dans l’emploi du temps, en équivalent TD (CM × 1,5, TD ×
        1, TP et SAÉ × 2/3). Service dû : celui de la catégorie de personnel (réglée dans les
        Configurations), plus ou moins les ajustements de la personne.
      </p>

      <p
        v-if="loadError"
        role="alert"
        class="rounded bg-yellow-50 p-3 text-sm text-yellow-800 flex-shrink-0"
      >
        {{ loadError }}
      </p>

      <p v-if="loading && !data" class="text-sm text-gray-500">Chargement du service…</p>

      <PageMessage v-else-if="accessDenied" title="Accès refusé" heading="h2">
        Cette page est réservée aux enseignants de l’année choisie.
      </PageMessage>

      <section
        v-else-if="self && data"
        class="max-w-3xl rounded-lg bg-gray-50 p-4"
        :aria-label="`Service de ${self.firstName} ${self.lastName}`"
      >
        <TeacherServiceDetail :teacher="self" :year-weeks="data.weeks" />
      </section>

      <div
        v-else-if="noPlacedCourse"
        class="rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center"
      >
        <h3 class="font-semibold text-gray-800">Aucun cours placé pour cette année</h3>
        <p class="mt-1 text-sm text-gray-600">
          Le service se calcule à partir des cours placés dans l’emploi du temps.
        </p>
      </div>

      <template v-else-if="data">
        <div class="flex flex-col sm:flex-row gap-3 flex-shrink-0">
          <input
            v-model="query"
            type="search"
            placeholder="Rechercher un enseignant…"
            aria-label="Rechercher un enseignant"
            class="block w-full sm:w-64 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
          />
          <select
            v-model="categoryId"
            aria-label="Catégorie"
            class="block w-full sm:w-48 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
          >
            <option value="">Toutes les catégories</option>
            <option v-for="option in categoryOptions" :key="option.id" :value="option.id">
              {{ option.name }}
            </option>
          </select>
          <select
            :value="teachingId ?? ''"
            aria-label="Ressource"
            class="block w-full sm:w-72 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
            @change="
              chooseTeaching(
                ($event.target as HTMLSelectElement).value === ''
                  ? null
                  : Number(($event.target as HTMLSelectElement).value),
              )
            "
          >
            <option value="">Toutes les ressources</option>
            <optgroup
              v-for="group in teachingGroups"
              :key="group.promotion"
              :label="group.promotion"
            >
              <option v-for="o in group.options" :key="o.teachingId" :value="o.teachingId">
                {{ o.title }}
              </option>
            </optgroup>
          </select>
        </div>

        <div
          v-if="teachingId !== null"
          class="flex flex-col gap-2 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 sm:flex-row sm:items-start flex-shrink-0"
        >
          <div class="flex-1">
            <p class="font-semibold">
              {{ teachingTitle
              }}{{ teachingPromotions.length ? ` · ${teachingPromotions.join(', ')}` : '' }}
            </p>
            <p>
              {{ teachers.length }} enseignant{{ teachers.length > 1 ? 's' : '' }} :
              {{ teachers.map((t) => `${t.firstName} ${t.lastName}`).join(', ') || 'aucun' }}.
            </p>
            <p>
              Les colonnes CM, TD, TP et Éq. TD ne comptent que cette ressource ; l’avancement porte
              sur tout le service de l’enseignant.
            </p>
          </div>
          <button
            type="button"
            class="self-start rounded-md border border-blue-300 bg-white px-3 py-1.5 font-semibold"
            @click="chooseTeaching(null)"
          >
            Retirer le filtre
          </button>
        </div>

        <template v-if="view === 'teachers'">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 flex-shrink-0">
            <div class="rounded-lg bg-white p-4 shadow-sm">
              <p class="text-xs font-semibold text-gray-500">
                Équivalent TD réalisé{{ teachingId !== null ? ' sur la ressource' : '' }}
              </p>
              <p class="text-2xl font-bold text-gray-900">
                {{ formatHours(shownEquivalentTd) }} <span class="text-sm font-normal">h</span>
              </p>
            </div>
            <div class="rounded-lg bg-white p-4 shadow-sm">
              <p class="text-xs font-semibold text-gray-500">Service dû</p>
              <p class="text-2xl font-bold text-gray-900">
                {{ formatHours(totals.due) }} <span class="text-sm font-normal">h</span>
              </p>
            </div>
            <div class="rounded-lg bg-white p-4 shadow-sm">
              <p class="text-xs font-semibold text-gray-500">Heures complémentaires</p>
              <p class="text-2xl font-bold text-gray-900">
                {{ formatHours(totals.extra) }} <span class="text-sm font-normal">h</span>
              </p>
            </div>
            <div class="rounded-lg bg-white p-4 shadow-sm">
              <p class="text-xs font-semibold text-gray-500">Enseignants en dépassement</p>
              <p class="text-2xl font-bold text-gray-900">
                {{ totals.overCount }}
                <span class="text-sm font-normal">/ {{ teachers.length }}</span>
              </p>
            </div>
          </div>

          <!-- min-h-0 + max-h-none : le tableau prend la hauteur restante au lieu des 75vh. -->
          <div class="table-scroll min-h-0 max-h-none">
            <table class="min-w-full text-sm" aria-label="Service des enseignants">
              <thead class="table-head text-xs uppercase tracking-wide">
                <tr>
                  <th scope="col" class="px-3 py-2 text-left" :aria-sort="ariaSort('name')">
                    <button
                      type="button"
                      class="-mx-1 inline-flex min-h-7 min-w-7 items-center justify-center gap-1 rounded px-1 font-semibold uppercase hover:bg-slate-200"
                      @click="sortBy('name')"
                    >
                      Enseignant
                    </button>
                  </th>
                  <th scope="col" class="px-3 py-2 text-left">Catégorie</th>
                  <th scope="col" class="px-3 py-2 text-left">
                    {{ teachingId === null ? 'Ressources' : 'Ressource' }}
                  </th>
                  <th
                    v-for="column in columns"
                    :key="column.key"
                    scope="col"
                    class="px-3 py-2 text-right whitespace-nowrap"
                    :aria-sort="ariaSort(column.key)"
                  >
                    <button
                      type="button"
                      class="-mx-1 inline-flex min-h-7 min-w-7 items-center justify-center gap-1 rounded px-1 font-semibold uppercase hover:bg-slate-200"
                      @click="sortBy(column.key)"
                    >
                      {{ column.label }}
                      <span v-if="sortKey === column.key" aria-hidden="true">{{
                        sortDirection === 1 ? '▲' : '▼'
                      }}</span>
                    </button>
                  </th>
                  <th scope="col" class="px-3 py-2 text-left" :aria-sort="ariaSort('progress')">
                    <button
                      type="button"
                      class="-mx-1 inline-flex min-h-7 min-w-7 items-center justify-center gap-1 rounded px-1 font-semibold uppercase hover:bg-slate-200"
                      @click="sortBy('progress')"
                    >
                      Avancement
                      <span v-if="sortKey === 'progress'" aria-hidden="true">{{
                        sortDirection === 1 ? '▲' : '▼'
                      }}</span>
                    </button>
                  </th>
                  <th scope="col" class="px-3 py-2 text-right" :aria-sort="ariaSort('extra')">
                    <button
                      type="button"
                      class="-mx-1 inline-flex min-h-7 min-w-7 items-center justify-center gap-1 rounded px-1 font-semibold uppercase hover:bg-slate-200"
                      @click="sortBy('extra')"
                    >
                      Compl.
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr v-if="teachers.length === 0">
                  <td colspan="10" class="px-3 py-6 text-center text-gray-500">
                    Aucun enseignant ne correspond.
                  </td>
                </tr>
                <tr
                  v-for="teacher in teachers"
                  :key="teacher.teacherId"
                  class="cursor-pointer hover:bg-gray-50"
                  @click="openDetail(teacher.teacherId)"
                >
                  <td class="px-3 py-2 whitespace-nowrap">
                    <button
                      type="button"
                      class="-my-1 min-h-7 py-1 font-semibold text-gray-900 underline-offset-2 hover:underline"
                      :data-teacher-id="teacher.teacherId"
                      :aria-label="`Détail du service de ${teacher.firstName} ${teacher.lastName}`"
                      @click.stop="openDetail(teacher.teacherId)"
                    >
                      {{ teacher.firstName }} {{ teacher.lastName }}
                    </button>
                    <span class="ml-1 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">{{
                      teacher.acronym
                    }}</span>
                  </td>
                  <td class="px-3 py-2 whitespace-nowrap text-gray-700">
                    {{ categoryLabel(teacher.category) }}
                  </td>
                  <td class="px-3 py-2">
                    <div class="flex gap-1 whitespace-nowrap">
                      <span
                        v-for="t in teacher.teachings.slice(0, MAX_CHIPS)"
                        :key="t.teachingId"
                        class="rounded bg-violet-100 px-1.5 py-0.5 text-xs font-semibold text-violet-900"
                        :title="teachingTooltip(t)"
                        >{{ teachingCode(t.title) }}</span
                      >
                      <span
                        v-if="teacher.teachings.length > MAX_CHIPS"
                        class="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600"
                        :title="
                          teacher.teachings
                            .slice(MAX_CHIPS)
                            .map((t) => teachingCode(t.title))
                            .join(', ')
                        "
                        >+{{ teacher.teachings.length - MAX_CHIPS }}</span
                      >
                      <span v-if="teacher.teachings.length === 0" class="text-gray-500">—</span>
                    </div>
                  </td>
                  <td class="px-3 py-2 text-right tabular-nums">
                    {{ teacher.dueHours === null ? '—' : `${teacher.dueHours} h` }}
                  </td>
                  <td class="px-3 py-2 text-right tabular-nums">
                    {{ formatHours(teacher.hours.CM) }}
                  </td>
                  <td class="px-3 py-2 text-right tabular-nums">
                    {{ formatHours(teacher.hours.TD) }}
                  </td>
                  <td class="px-3 py-2 text-right tabular-nums">
                    {{ formatHours(teacher.hours.TP + teacher.hours.SAE) }}
                  </td>
                  <td class="px-3 py-2 text-right font-semibold tabular-nums">
                    {{ formatHours(teacher.hours.equivalentTd) }}
                  </td>
                  <td class="px-3 py-2">
                    <div
                      v-if="progressPercent(teacher) !== null"
                      class="flex min-w-40 items-center gap-2"
                    >
                      <div class="h-2.5 flex-1 overflow-hidden rounded bg-gray-200">
                        <div
                          :class="['h-full', gaugeClass(teacher)]"
                          :style="{ width: `${Math.min(100, progressPercent(teacher) ?? 0)}%` }"
                        ></div>
                      </div>
                      <span class="w-12 text-right text-xs font-semibold tabular-nums"
                        >{{ progressPercent(teacher) }} %</span
                      >
                    </div>
                    <span v-else class="text-xs text-gray-500">Pas de service dû</span>
                  </td>
                  <td class="px-3 py-2 text-right tabular-nums">
                    <span
                      v-if="(teacher.extraHours ?? 0) > 0"
                      class="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800"
                      >+{{ formatHours(teacher.extraHours ?? 0) }} h</span
                    >
                    <span v-else class="text-gray-500">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <template v-else>
          <ServiceWeekReport
            :teachers="teachers"
            :year-weeks="data.weeks"
            :week-number="weekNumber"
            @select-week="(n) => (weekNumber = n)"
            @open-teacher="(id) => openDetail(id, 'weeks')"
          />
          <ServiceYearOverview
            :teachers="teachers"
            :year-weeks="data.weeks"
            :week-number="weekNumber"
            @select-week="(n) => (weekNumber = n)"
            @open-teacher="(id) => openDetail(id, 'weeks')"
          />
        </template>
      </template>
      <TeacherServiceDrawer
        v-if="selected && data"
        :teacher="selected"
        :year-weeks="data.weeks"
        :year-name="yearName"
        :initial-tab="detailTab"
        :highlighted-week-id="highlightedWeekId"
        @close="closeDetail"
        @open-teaching="chooseTeaching"
      />
    </div>
  </MainLayout>
</template>
