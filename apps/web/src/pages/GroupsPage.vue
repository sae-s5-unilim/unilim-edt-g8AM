<script setup lang="ts">
import AdminLayout from '@/layouts/AdminLayout.vue';
import GroupListManager from '@/features/groups/GroupListManager.vue';
import SubgroupListManager from '@/features/groups/SubgroupListManager.vue';
import { ref, computed } from 'vue';
import PromotionListManager from '@/features/groups/PromotionListManager.vue';
import { useYearsStore } from '@/stores/yearsStore';
import { useSubgroupWords } from '@/features/groups/subgroupLabel';

const yearsStore = useYearsStore();
const words = useSubgroupWords();
const yearId = computed(() => yearsStore.selectedYearId ?? 1);

const selectedPromotionId = ref<number | undefined>();
const selectedGroupId = ref<number | undefined>();
const subgroupEditedTrigger = ref<number>(0);

const activeTab = ref<'promotions' | 'groups' | 'subgroups'>('promotions');
const tabs = computed(() => [
  { key: 'promotions' as const, label: '1. Promotions' },
  { key: 'groups' as const, label: '2. Groupes' },
  { key: 'subgroups' as const, label: `3. ${words.value.plural}` },
]);

/**
 * Guide d'ajout masquable (maquette) : une fois compris, il prend de la place. Le choix est
 * gardé dans ce navigateur ; si le stockage est indisponible, le guide reste simplement affiché.
 */
const GUIDE_KEY = 'edt_groupes_guide_masque';
const readGuideHidden = (): boolean => {
  try {
    return localStorage.getItem(GUIDE_KEY) === '1';
  } catch {
    return false;
  }
};
const guideHidden = ref(readGuideHidden());
function setGuideHidden(hidden: boolean): void {
  guideHidden.value = hidden;
  try {
    if (hidden) localStorage.setItem(GUIDE_KEY, '1');
    else localStorage.removeItem(GUIDE_KEY);
  } catch {
    // Stockage indisponible : le choix ne vaut que pour cette visite.
  }
}

const handlePromotionSelect = (id: number) => {
  if (selectedPromotionId.value === id) {
    selectedPromotionId.value = undefined;
    selectedGroupId.value = undefined;
    return;
  }
  selectedPromotionId.value = id;
  selectedGroupId.value = undefined;
  activeTab.value = 'groups';
};

const handleGroupSelect = (id: number) => {
  if (selectedGroupId.value === id) {
    selectedGroupId.value = undefined;
    return;
  }
  selectedGroupId.value = id;
  activeTab.value = 'subgroups';
};

const handlePromotionDeleted = (id: number) => {
  if (selectedPromotionId.value === id) {
    selectedPromotionId.value = undefined;
    selectedGroupId.value = undefined;
  }
};

const handleSubgroupChanged = () => {
  // Trigger a refresh of the groups list
  subgroupEditedTrigger.value += 1;
};

const handleGroupAdded = () => {
  subgroupEditedTrigger.value += 1;
};

const handleGroupEdited = (group?: { id: number; archived?: boolean }) => {
  if (group?.archived && selectedGroupId.value === group.id) {
    selectedGroupId.value = undefined;
  }
};
</script>

<template>
  <AdminLayout>
    <div class="flex flex-col w-full h-full min-h-0 gap-3 sm:gap-4">
      <!-- Explication sur l'ajout d'un groupe et d'un sous-groupe -->
      <section
        v-if="!guideHidden"
        class="bg-blue-50 border border-blue-200 text-blue-900 rounded-card p-3.5 sm:p-4 text-xs sm:text-sm flex items-start gap-3"
        aria-label="Guide d'ajout"
      >
        <div class="flex flex-col gap-1.5 leading-relaxed w-full">
          <div class="flex items-start justify-between gap-2">
            <p class="font-semibold text-blue-950">
              Guide d'ajout d'un groupe ou d'un {{ words.lower }} :
            </p>
            <button
              type="button"
              class="btn btn-ghost btn-sm -mt-1 text-blue-900"
              @click="setGuideHidden(true)"
            >
              Masquer le guide
            </button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-slate-700">
            <div class="flex items-start gap-2 bg-white/70 p-2 rounded-ctl border border-blue-100">
              <span
                class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex-shrink-0 mt-0.5"
                >1</span
              >
              <span>
                <strong>Ajouter un groupe :</strong> Cliquez d'abord sur une <em>promotion</em> dans
                la première colonne pour la sélectionner, puis cliquez sur le bouton
                <strong class="text-brand-ink font-bold">+</strong> dans la colonne
                <em>Groupes</em>.
              </span>
            </div>
            <div class="flex items-start gap-2 bg-white/70 p-2 rounded-ctl border border-blue-100">
              <span
                class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex-shrink-0 mt-0.5"
                >2</span
              >
              <span>
                <strong>Ajouter un {{ words.lower }} :</strong> Cliquez d'abord sur un
                <em>groupe</em> dans la deuxième colonne pour le sélectionner, puis cliquez sur le
                bouton <strong class="text-brand-ink font-bold">+</strong> dans la colonne
                <em>{{ words.title }}</em
                >.
              </span>
            </div>
          </div>
        </div>
      </section>
      <button
        v-else
        type="button"
        class="self-start text-xs font-semibold text-indigo-700 underline"
        @click="setGuideHidden(false)"
      >
        Afficher le guide d'ajout
      </button>

      <!-- Onglets responsive (< lg) -->
      <div
        class="inline-flex lg:hidden self-start flex-wrap gap-0.5 rounded-ctl border border-slate-300 bg-white p-0.5"
        role="group"
        aria-label="Colonne affichée"
      >
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          :aria-pressed="activeTab === tab.key"
          :class="[
            'rounded px-3 py-1.5 text-xs sm:text-sm font-semibold',
            activeTab === tab.key ? 'bg-brand text-ink ring-1 ring-ink' : 'text-ink-muted',
          ]"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Contenu : 3 colonnes sur lg+, onglets sur < lg -->
      <div class="flex flex-1 min-h-0 gap-4 lg:gap-6 w-full h-full">
        <PromotionListManager
          class="h-full"
          :class="[
            'lg:w-1/3 lg:block',
            activeTab === 'promotions' ? 'w-full block' : 'hidden lg:block',
          ]"
          :year-id="yearId"
          :selected-promotion-id="selectedPromotionId"
          @select="handlePromotionSelect"
          @successfully-deleted="handlePromotionDeleted"
        />
        <GroupListManager
          class="h-full"
          :class="[
            'lg:w-1/3 lg:block',
            activeTab === 'groups' ? 'w-full block' : 'hidden lg:block',
          ]"
          :year-id="yearId"
          :promotion-id="selectedPromotionId"
          :selected-group-id="selectedGroupId"
          :subgroup-edited-trigger="subgroupEditedTrigger"
          @select="handleGroupSelect"
          @successfully-added="handleGroupAdded"
          @successfully-edited="handleGroupEdited"
        />
        <SubgroupListManager
          :year-id="yearId"
          :promotion-id="selectedPromotionId"
          :group-id="selectedGroupId"
          class="h-full"
          :class="[
            'lg:w-1/3 lg:block',
            activeTab === 'subgroups' ? 'w-full block' : 'hidden lg:block',
          ]"
          @successfully-added="handleSubgroupChanged"
          @successfully-edited="handleSubgroupChanged"
        />
      </div>
    </div>
  </AdminLayout>
</template>
