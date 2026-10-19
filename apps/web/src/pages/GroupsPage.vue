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
</script>

<template>
  <AdminLayout>
    <div class="flex flex-col w-full h-full min-h-0 gap-3 sm:gap-4">
      <!-- Explication sur l'ajout d'un groupe et d'un sous-groupe -->
      <div
        class="bg-blue-50 border border-blue-200 text-blue-900 rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm shadow-xs flex items-start gap-3"
      >
        <div class="flex flex-col gap-1.5 leading-relaxed w-full">
          <p class="font-semibold text-blue-950">
            Guide d'ajout d'un groupe ou d'un {{ words.lower }} :
          </p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-slate-700">
            <div class="flex items-start gap-2 bg-white/70 p-2 rounded-xl border border-blue-100">
              <span
                class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex-shrink-0 mt-0.5"
                >1</span
              >
              <span>
                <strong>Ajouter un groupe :</strong> Cliquez d'abord sur une <em>promotion</em> dans
                la première colonne pour la sélectionner, puis cliquez sur le bouton
                <strong class="text-pink-600 font-bold">+</strong> dans la colonne <em>Groupes</em>.
              </span>
            </div>
            <div class="flex items-start gap-2 bg-white/70 p-2 rounded-xl border border-blue-100">
              <span
                class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex-shrink-0 mt-0.5"
                >2</span
              >
              <span>
                <strong>Ajouter un {{ words.lower }} :</strong> Cliquez d'abord sur un
                <em>groupe</em> dans la deuxième colonne pour le sélectionner, puis cliquez sur le
                bouton <strong class="text-pink-600 font-bold">+</strong> dans la colonne
                <em>{{ words.title }}</em
                >.
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Onglets responsive (< lg) -->
      <div class="flex lg:hidden items-center justify-between flex-wrap gap-2">
        <div
          class="flex bg-white p-1 rounded-xl shadow-xs border border-slate-200 self-start gap-1 flex-wrap"
        >
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition"
            :class="
              activeTab === 'promotions'
                ? 'bg-pink-100 text-pink-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            "
            @click="activeTab = 'promotions'"
          >
            1. Promotions
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition"
            :class="
              activeTab === 'groups'
                ? 'bg-pink-100 text-pink-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            "
            @click="activeTab = 'groups'"
          >
            2. Groupes
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition"
            :class="
              activeTab === 'subgroups'
                ? 'bg-pink-100 text-pink-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            "
            @click="activeTab = 'subgroups'"
          >
            3. {{ words.plural }}
          </button>
        </div>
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
