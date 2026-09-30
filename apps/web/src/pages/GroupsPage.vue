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
};

const handleGroupSelect = (id: number) => {
  if (selectedGroupId.value === id) {
    selectedGroupId.value = undefined;
    return;
  }
  selectedGroupId.value = id;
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
    <div class="flex gap-10 w-full h-full">
      <PromotionListManager
        class="w-full h-full"
        :year-id
        :selected-promotion-id="selectedPromotionId"
        @select="handlePromotionSelect"
        @successfully-deleted="handlePromotionDeleted"
      />
      <GroupListManager
        class="w-full h-full"
        :promotion-id="selectedPromotionId"
        :selected-group-id="selectedGroupId"
        :subgroup-edited-trigger="subgroupEditedTrigger"
        @select="handleGroupSelect"
      />
      <SubgroupListManager
        :group-id="selectedGroupId"
        class="w-full h-full"
        @successfully-edited="handleSubgroupSuccessfullyEdited"
      />
    </div>
  </AdminLayout>
</template>
