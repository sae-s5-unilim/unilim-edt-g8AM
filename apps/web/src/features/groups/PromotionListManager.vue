<script setup lang="ts">
import ListManager from '@/ui/list/ListManager.vue';
import { onMounted, computed, ref } from 'vue';
import { useLabelsStore } from '@/stores/labelsStore';
import { Item } from '@/types/models/utils';
import AddPromotionPopup from '@/features/groups/AddPromotionPopup.vue';
import EditPromotionPopup from '@/features/groups/EditPromotionPopup.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import type { Promotion } from '@/types/models/groups';
import { usePromotionService } from '@/services/groups/promotionService';

const labelsStore = useLabelsStore();

const props = defineProps<{ yearId: number; selectedPromotionId?: number }>();

const emit = defineEmits([
  'select',
  'successfullyAdded',
  'successfullyEdited',
  'successfullyDeleted',
]);

const promotionService = usePromotionService();
const promotions = ref<Item[] | undefined>();

const promotionToEditId = ref<number | undefined>();

const isAddPromotionPopupVisible = ref<boolean>(false);

const errorMessage = ref<string>();

onMounted(() => {
  fetchPromotions();
  void labelsStore.fetchLabels();
});

const title = computed(() => {
  return labelsStore.getLabel('Promotion');
});

const showAddPromotionPopup = () => (isAddPromotionPopupVisible.value = true);
const hideAddPromotionPopup = () => (isAddPromotionPopupVisible.value = false);

const showEditPromotionPopup = (promotionId: number) => (promotionToEditId.value = promotionId);
const hideEditPromotionPopup = () => (promotionToEditId.value = undefined);

const showError = (error: string) => (errorMessage.value = error);

const formatPromotionLabel = (promotion: Promotion) => {
  if (!promotion.semesters?.length) {
    return promotion.name;
  }

  const semestersList = promotion.semesters
    .map((semester) => `S${semester.semester_number}`)
    .join(', ');

  return `${promotion.name} (${semestersList})`;
};

const fetchPromotions = () => {
  promotionService
    .getPromotions(props.yearId)
    .then(
      (returnedPromotions: Promotion[]) =>
        (promotions.value = returnedPromotions.map((promotion) => ({
          ...promotion,
          name: formatPromotionLabel(promotion),
        }))),
    )
    .catch(showError);
};

const handleSelect = (item: number) => {
  emit('select', item);
};

const handleAdd = () => {
  showAddPromotionPopup();
};

const handleSuccessfullyAdded = () => {
  hideAddPromotionPopup();
  fetchPromotions();
  emit('successfullyAdded');
};

const handleSuccessfullyEdited = (promotion: Promotion) => {
  hideEditPromotionPopup();
  fetchPromotions();
  emit('successfullyEdited', promotion);
};

const handleSuccessfullyDeleted = (id: number) => {
  hideEditPromotionPopup();
  fetchPromotions();
  emit('successfullyDeleted', id);
};
</script>

<template>
  <div>
    <ListManager
      :title="title"
      has-add
      can-add
      :items="promotions"
      :selected-items-id="selectedPromotionId ? [selectedPromotionId] : undefined"
      @select="handleSelect"
      @edit="showEditPromotionPopup"
      @add="handleAdd"
    />
    <AddPromotionPopup
      v-if="isAddPromotionPopupVisible"
      :year-id
      @successfully-added="handleSuccessfullyAdded"
      @cancel="hideAddPromotionPopup"
    />
    <EditPromotionPopup
      v-if="promotionToEditId"
      :promotion-id="promotionToEditId"
      :year-id="props.yearId"
      @successfully-edited="handleSuccessfullyEdited"
      @successfully-deleted="handleSuccessfullyDeleted"
      @cancel="hideEditPromotionPopup"
    />
    <ErrorPopup v-if="errorMessage" :message="errorMessage" />
  </div>
</template>
