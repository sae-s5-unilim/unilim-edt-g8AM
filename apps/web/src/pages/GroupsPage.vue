<script setup lang="ts">
import AdminLayout from '@/layouts/AdminLayout.vue';
import GroupListManager from '@/features/groups/GroupListManager.vue';
import SubgroupListManager from '@/features/groups/SubgroupListManager.vue';
import { ref } from 'vue';
import PromotionListManager from '@/features/groups/PromotionListManager.vue';

const yearId = ref<number>(1);
const selectedPromotionId = ref<number | undefined>();
const selectedGroupId = ref<number | undefined>();
const subgroupEditedTrigger = ref<number>(0);

const activeTab = ref<'promotions' | 'groups' | 'subgroups'>('promotions');

const unselectPromotion = () => {
  selectedPromotionId.value = undefined;
  selectedGroupId.value = undefined;
};

const handlePromotionSelect = (id: number) => {
  if (selectedPromotionId.value === id) {
    unselectPromotion();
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
    unselectPromotion();
  }
};

const handleSubgroupSuccessfullyEdited = () => {
  // Trigger a refresh of the groups list
  subgroupEditedTrigger.value += 1;
};
</script>

<template>
  <AdminLayout>
    <div class="flex flex-col w-full h-full min-h-0 gap-3 sm:gap-4">
      <!-- Onglets responsive (< lg) -->
      <div class="flex items-center justify-between flex-wrap gap-2">
        <div
          class="flex lg:hidden bg-white p-1 rounded-xl shadow-xs border border-slate-200 self-start gap-1 flex-wrap"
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
            2. Groupes {{ selectedPromotionId ? '(filtré)' : '' }}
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
            3. Sous-groupes {{ selectedGroupId ? '(filtré)' : '' }}
          </button>
        </div>

        <div v-if="selectedPromotionId || selectedGroupId" class="flex items-center gap-2 text-xs">
          <span class="text-slate-500 font-medium">Filtrage actif</span>
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-full font-medium transition cursor-pointer"
            title="Afficher tous les groupes et sous-groupes sans filtre"
            @click="unselectPromotion"
          >
            <span>Tout afficher</span>
            <span class="font-bold">✕</span>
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
          @successfully-edited="handleSubgroupSuccessfullyEdited"
        />
      </div>
    </div>
  </AdminLayout>
</template>
