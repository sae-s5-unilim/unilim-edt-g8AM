<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { WaitingCounts } from '@unilim-edt/shared';
import type { EdtGroupItem, EdtYearGroups } from '@/types/models/edt';
import {
  buildGroupValue,
  buildPromoValue,
  buildSubgroupValue,
  extractYearLabel,
  findMatchingYear,
  formatSelectedGroupDisplay,
  isPromoSelection,
} from '@/features/timetable/selectedGroupDisplay';

const props = defineProps<{
  years: EdtYearGroups[];
  modelValue: string | null;
  loading?: boolean;
  /** Cours en attente de la semaine affichée, par public : une pastille par bouton concerné. */
  waitingCounts?: WaitingCounts | null;
  customBadge?: string | null;
}>();

const waitingFor = (kind: keyof WaitingCounts, id: number): number =>
  props.waitingCounts?.[kind][String(id)] ?? 0;

const emit = defineEmits<{
  (event: 'update:modelValue', value: string | null): void;
}>();

const search = ref('');
const activeYear = ref<string | null>(null);

const filteredYears = computed(() => {
  const filter = search.value.trim().toLowerCase();

  if (!filter) {
    return props.years;
  }

  return props.years
    .map((year) => ({
      ...year,
      groups: year.groups.filter((group) => group.name.toLowerCase().includes(filter)),
    }))
    .filter((year) => year.groups.length > 0);
});

watch(
  () => props.years,
  (next) => {
    if (!activeYear.value && next.length > 0) {
      activeYear.value = next[0].label;
    }
  },
  { immediate: true },
);

watch(
  () => props.modelValue,
  (selection) => {
    if (!selection) {
      return;
    }

    const matchingYear = findMatchingYear(selection, props.years);
    if (matchingYear) {
      activeYear.value = matchingYear.label;
    }
  },
  { immediate: true },
);

const hasResults = computed(() => filteredYears.value && filteredYears.value.length > 0);

// Restructure groups and subgroups hierarchy
const groupsHierarchy = computed(() => {
  return filteredYears.value.map((year) => ({
    ...year,
    groupStructure: buildGroupHierarchy(year.groups),
  }));
});

/** Groupe avec ses sous-groupes ; un sous-groupe sans groupe parent reste seul. */
type GroupNode = EdtGroupItem & { subgroups?: EdtGroupItem[] };

function buildGroupHierarchy(groups: EdtGroupItem[]): GroupNode[] {
  const hierarchy: GroupNode[] = [];
  const groupMap = new Map<number, EdtGroupItem & { subgroups: EdtGroupItem[] }>();

  groups.forEach((item) => {
    if (item.type === 'group') {
      groupMap.set(item.id, {
        ...item,
        subgroups: [],
      });
    }
  });

  groups.forEach((item) => {
    if (item.type === 'subgroup') {
      const parentGroup = Array.from(groupMap.values()).find((g) => item.name.startsWith(g.name));
      if (parentGroup) {
        parentGroup.subgroups.push(item);
      } else {
        hierarchy.push(item);
      }
    }
  });

  groupMap.forEach((group) => {
    hierarchy.push(group);
  });

  return hierarchy;
}

function selectGroup(group: string) {
  emit('update:modelValue', group);
}

const isExpanded = ref(!props.modelValue);

const selectedGroupDisplay = computed(() =>
  formatSelectedGroupDisplay(props.modelValue, props.years),
);

// Choisir un groupe ne replie plus la liste : on enchaîne souvent plusieurs choix, et le bouton
// « Masquer » suffit pour la fermer.
function handleSelectGroup(group: string) {
  selectGroup(group);
}
</script>

<template>
  <div
    class="flex flex-col p-4 sm:p-5 bg-white rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200 transition-all"
  >
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 sm:gap-3">
        <h1 class="text-lg sm:text-xl font-bold text-slate-800">Groupes</h1>
        <span
          class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-pink-100 text-pink-800 max-w-[200px] sm:max-w-none truncate"
        >
          {{ customBadge || selectedGroupDisplay }}
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div class="flex items-center gap-2">
          <slot name="actions"></slot>
        </div>
        <button
          type="button"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-medium text-slate-700 transition"
          :title="isExpanded ? 'Masquer la liste des groupes' : 'Changer de groupe'"
          @click="isExpanded = !isExpanded"
        >
          <span>{{ isExpanded ? 'Masquer' : 'Changer' }}</span>
          <svg
            aria-hidden="true"
            class="w-4 h-4 transition-transform duration-200"
            :class="{ 'rotate-180': isExpanded }"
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
      </div>
    </div>

    <!-- Panneau dépliable de sélection des groupes -->
    <div v-show="isExpanded" class="mt-4 pt-4 border-t border-slate-100 flex flex-col gap-3">
      <div class="relative">
        <svg
          aria-hidden="true"
          class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          v-model="search"
          type="text"
          aria-label="Rechercher un groupe"
          placeholder="Rechercher un groupe..."
          class="w-full rounded-lg border border-gray-300 bg-white pl-9 pr-8 py-2 text-xs sm:text-sm text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
        />
        <button
          v-if="search"
          type="button"
          class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
          title="Effacer la recherche"
          aria-label="Effacer la recherche"
          @click="search = ''"
        >
          <svg
            aria-hidden="true"
            class="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <div v-if="loading" class="overflow-y-auto max-h-60 sm:max-h-72">
        <div class="flex flex-col gap-4">
          <div v-for="index in 3" :key="index">
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-2.5">
                <div class="h-5 w-20 bg-gray-300 rounded"></div>
                <div class="h-5 w-8 bg-indigo-100 rounded-full"></div>
              </div>
              <div class="h-8 w-32 bg-gray-300 rounded-lg"></div>
            </div>
            <div class="flex flex-wrap gap-2">
              <div v-for="slot in 8" :key="slot" class="h-9 w-16 bg-gray-300 rounded-lg" />
            </div>
          </div>
        </div>
      </div>

      <div v-else class="overflow-y-auto max-h-60 sm:max-h-80">
        <div v-if="hasResults" class="flex flex-col gap-4">
          <section v-for="year in groupsHierarchy" :key="year.label" class="group-selector__year">
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-2.5">
                <h3 class="text-sm font-bold text-gray-800">
                  {{ year.label }}
                </h3>
                <span class="text-xs font-semibold bg-indigo-50 px-2 py-0.5 rounded-full">
                  {{ year.groups.length }}
                </span>
              </div>
              <button
                v-if="!search"
                type="button"
                class="group-selector__promo-button"
                :class="{
                  'group-selector__promo-button--active':
                    isPromoSelection(modelValue) &&
                    (extractYearLabel(modelValue) === year.label ||
                      extractYearLabel(modelValue) === year.id.toString()),
                }"
                @click="handleSelectGroup(buildPromoValue(year.label))"
              >
                Promo entière
                <span
                  v-if="waitingFor('promotions', year.id) > 0"
                  class="group-selector__waiting"
                  :title="`${waitingFor('promotions', year.id)} cours en attente de placement`"
                >
                  {{ waitingFor('promotions', year.id) }}
                </span>
              </button>
            </div>

            <div class="flex flex-wrap gap-2">
              <template v-for="item in year.groupStructure" :key="`${item.type}-${item.id}`">
                <button
                  v-if="item.type === 'group'"
                  type="button"
                  class="group-selector__button"
                  :class="{
                    'group-selector__button--active': modelValue === buildGroupValue(item.id),
                  }"
                  @click="handleSelectGroup(buildGroupValue(item.id))"
                >
                  {{ item.name }}
                  <span
                    v-if="waitingFor('groups', item.id) > 0"
                    class="group-selector__waiting"
                    :title="`${waitingFor('groups', item.id)} cours en attente de placement`"
                  >
                    {{ waitingFor('groups', item.id) }}
                  </span>
                </button>

                <template v-if="item.type === 'group' && item.subgroups?.length">
                  <button
                    v-for="subgroup in item.subgroups"
                    :key="`subgroup-${subgroup.id}`"
                    type="button"
                    class="group-selector__button group-selector__button--subgroup"
                    :class="{
                      'group-selector__button--active':
                        modelValue === buildSubgroupValue(subgroup.id),
                    }"
                    @click="handleSelectGroup(buildSubgroupValue(subgroup.id))"
                  >
                    {{ subgroup.name }}
                    <span
                      v-if="waitingFor('subgroups', subgroup.id) > 0"
                      class="group-selector__waiting"
                      :title="`${waitingFor('subgroups', subgroup.id)} cours en attente de placement`"
                    >
                      {{ waitingFor('subgroups', subgroup.id) }}
                    </span>
                  </button>
                </template>

                <button
                  v-if="item.type !== 'group'"
                  type="button"
                  class="group-selector__button group-selector__button--subgroup"
                  :class="{
                    'group-selector__button--active': modelValue === buildSubgroupValue(item.id),
                  }"
                  @click="handleSelectGroup(buildSubgroupValue(item.id))"
                >
                  {{ item.name }}
                  <span
                    v-if="waitingFor('subgroups', item.id) > 0"
                    class="group-selector__waiting"
                    :title="`${waitingFor('subgroups', item.id)} cours en attente de placement`"
                  >
                    {{ waitingFor('subgroups', item.id) }}
                  </span>
                </button>
              </template>
            </div>
          </section>
        </div>
        <div v-else class="flex flex-col items-center justify-center py-16 px-4">
          <div class="rounded-full bg-gradient-to-br from-indigo-50 to-purple-50 p-4 mb-4">
            <svg
              aria-hidden="true"
              class="w-12 h-12 text-indigo-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
          </div>
          <p class="text-sm font-semibold text-gray-700 mb-1">Aucun groupe trouvé</p>
          <p class="text-xs text-gray-500 text-center">
            Essayez une autre recherche ou effacez les filtres
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.group-selector__waiting {
  margin-left: 0.375rem;
  padding: 0 0.375rem;
  min-width: 1.25rem;
  border-radius: 9999px;
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 1.25rem;
  text-align: center;
  background-color: #fef3c7;
  color: #b45309;
}

.group-selector__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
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

.group-selector__button:hover {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
  transform: translateY(-1px);
}

.group-selector__button--subgroup {
  font-size: 0.8125rem;
  padding: 0.4rem 0.875rem;
  background: white;
  border-color: #e5e7eb;
  color: #374151;
}

.group-selector__button--subgroup:hover {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
}

.group-selector__button--active {
  background: #ffd8e4;
  color: black;
  border-color: black;
  transform: translateY(-1px);
}

.group-selector__button--subgroup.group-selector__button--active {
  background: #ffd8e4;
}

.group-selector__promo-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  background: white;
  font-weight: 600;
  font-size: 0.8125rem;
  color: #6b7280;
  transition: all 0.2s ease;
  cursor: pointer;
}

.group-selector__promo-button:hover {
  border-color: black;
  background: rgb(228, 226, 226);
  color: black;
  transform: translateY(-1px);
}

.group-selector__promo-button--active {
  border-color: black;
  background: #ffd8e4;
  color: black;
}

.group-selector__year {
  border-radius: 1rem;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  padding: 1rem;
  transition: all 0.2s ease;
}
</style>
