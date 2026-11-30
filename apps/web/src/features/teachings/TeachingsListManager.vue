<script setup lang="ts">
import { errorText } from '@/composables/useErrorMessage';
import ListManager from '@/ui/list/ListManager.vue';
import { Teaching } from '@/types/models/teachings';
import { computed, onMounted } from 'vue';
import AddTeachingPopup from '@/features/teachings/AddTeachingPopup.vue';
import EditTeachingPopup from '@/features/teachings/EditTeachingPopup.vue';
import { ref } from 'vue';
import { useLabelsStore } from '@/stores/labelsStore';
import { useTeachingService } from '@/services/teachingService';
import { Period } from '@/types/models/periods';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { usePeriodService } from '@/services/periodsService';
import { teachingListDetail } from '@/features/teachings/teachingListDetail';
import { sortTeachings } from '@/features/teachings/sortTeachings';
import { teachingPeriodIds, WHOLE_YEAR } from '@/features/teachings/teachingPeriods';
import { usePromotionService } from '@/services/groups/promotionService';
import type { Promotion } from '@/types/models/groups';

const labelsStore = useLabelsStore();

const props = defineProps<{
  yearId: number;
  selectedTeachingIds: number[];
}>();

const title = computed(() => {
  return labelsStore.getLabel('Enseignements');
});

const emit = defineEmits([
  'select',
  'successfullyAdded',
  'successfullyEdited',
  'successfullyDeleted',
]);

const teachingService = useTeachingService();
const periodsService = usePeriodService();

const teachings = ref<Teaching[]>([]);
const promotions = ref<Promotion[]>([]);
/**
 * Volumes CM, TD, TP sous chaque intitulé. Un enseignement sur toute l'année d'une promotion
 * apparaît dans chacun de ses semestres, avec la mention « Toute l'année ».
 */
const teachingItems = computed(() =>
  teachings.value.map((teaching) => ({
    ...teaching,
    detail: teachingListDetail(teaching),
    periodIds: teachingPeriodIds(teaching, promotions.value),
    badge: teaching.promotion_id == null ? undefined : WHOLE_YEAR,
  })),
);
const periods = ref<Period[]>([]);

const isAddTeachingPopupVisible = ref<boolean>(false);

const teachingToEditId = ref<number | undefined>();

const errorMessage = ref<string | undefined>();

const fetchTeachings = () => {
  if (!periods.value.length) {
    teachings.value = [];
    return;
  }
  teachingService
    .getTeachings(props.yearId, periods.value)
    .then((response) => (teachings.value = sortTeachings(response)))
    .catch((error: unknown) => (errorMessage.value = errorText(error)));
};

const fetchPeriodsAndTeachings = () => {
  Promise.all([
    periodsService.getPeriods(props.yearId),
    usePromotionService().getPromotions(props.yearId),
  ])
    .then(([periodsResponse, promotionsResponse]) => {
      periods.value = periodsResponse;
      promotions.value = promotionsResponse;
    })
    .then(fetchTeachings)
    .catch((error: unknown) => (errorMessage.value = errorText(error)));
};

onMounted(() => {
  fetchPeriodsAndTeachings();
});

const showAddTeachingPopup = () => (isAddTeachingPopupVisible.value = true);
const hideAddTeachingPopup = () => (isAddTeachingPopupVisible.value = false);

const showEditTeachingPopup = (teachingId: number) => (teachingToEditId.value = teachingId);
const hideEditTeachingPopup = () => (teachingToEditId.value = undefined);

const handleEdit = (id: number) => {
  showEditTeachingPopup(id);
};

const handleSelect = (teaching: Teaching) => {
  emit('select', teaching);
};

const handleSuccessfullyAdded = (teaching: Teaching) => {
  fetchTeachings();
  hideAddTeachingPopup();
  emit('successfullyAdded', teaching);
};

const handleSuccessfullyEdited = (teaching: Teaching) => {
  fetchTeachings();
  hideEditTeachingPopup();
  emit('successfullyEdited', teaching);
};

const handleSuccessfullyDeleted = (id: number) => {
  fetchTeachings();
  hideEditTeachingPopup();
  emit('successfullyDeleted', id);
};

const resetErrorMessage = () => (errorMessage.value = undefined);
</script>

<template>
  <div class="teachings-list-manager h-full w-full">
    <ListManager
      :title="title"
      has-add
      can-add
      :periods="periods"
      :items="teachingItems"
      :selected-items-id="selectedTeachingIds"
      @add="showAddTeachingPopup"
      @edit="handleEdit"
      @select="handleSelect"
    />

    <AddTeachingPopup
      v-if="isAddTeachingPopupVisible"
      :teaching-id="undefined"
      :year-id
      @successfully-added="handleSuccessfullyAdded"
      @cancel="hideAddTeachingPopup"
    />
    <EditTeachingPopup
      v-if="teachingToEditId"
      :teaching-id="teachingToEditId"
      :year-id
      @successfully-edited="handleSuccessfullyEdited"
      @successfully-deleted="handleSuccessfullyDeleted"
      @cancel="hideEditTeachingPopup"
    />

    <ErrorPopup v-if="errorMessage" :message="errorMessage!" @close="resetErrorMessage" />
  </div>
</template>
