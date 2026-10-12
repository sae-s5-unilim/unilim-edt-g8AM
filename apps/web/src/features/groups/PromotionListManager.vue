<script setup lang="ts">
import ListManager from '@/ui/list/ListManager.vue';
import { onMounted, computed, ref, watch } from 'vue';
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

watch(
  () => props.yearId,
  () => {
    promotions.value = undefined; 
    fetchPromotions(true);
  },
);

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

const fetchPromotions = (forceRefresh = false) => {
  promotionService
    .getPromotions(props.yearId, forceRefresh)
    .then((returnedPromotions: Promotion[]) => {
      const mapped = returnedPromotions.map((promotion) => ({
        ...promotion,
        name: formatPromotionLabel(promotion),
      }));
      if (promotions.value) {
        for (const current of promotions.value) {
          if (!mapped.some((p) => p.id === current.id)) {
            mapped.push(current);
          }
        }
      }
      promotions.value = mapped;
    })
    .catch(showError);
};

const handleSelect = (item: number) => {
  emit('select', item);
};

const handleAdd = () => {
  showAddPromotionPopup();
};

const handleSuccessfullyAdded = (newPromotion?: Promotion) => {
  hideAddPromotionPopup();
  if (newPromotion && newPromotion.id) {
    if (!promotions.value) promotions.value = [];
    if (!promotions.value.some((p) => p.id === newPromotion.id)) {
      promotions.value.push({
        ...newPromotion,
        name: formatPromotionLabel(newPromotion),
      });
    }
  }
  fetchPromotions(true);
  emit('successfullyAdded', newPromotion);
};

const handleSuccessfullyEdited = (promotion: Promotion) => {
  hideEditPromotionPopup();
  fetchPromotions(true);
  emit('successfullyEdited', promotion);
};

const handleSuccessfullyDeleted = (id: number) => {
  hideEditPromotionPopup();
  fetchPromotions(true);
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
