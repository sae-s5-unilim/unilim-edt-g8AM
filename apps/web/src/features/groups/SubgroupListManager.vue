<script setup lang="ts">
import ListManager from '@/ui/list/ListManager.vue';
import { onMounted, computed, ref, watch } from 'vue';
import { useLabelsStore } from '@/stores/labelsStore';
import { Item } from '@/types/models/utils';
import { Subgroup } from '@/types/models/groups';
import AddSubgroupPopup from '@/features/groups/AddSubgroupPopup.vue';
import EditSubgroupPopup from '@/features/groups/EditSubgroupPopup.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { useSubgroupService } from '@/services/groups/subgroupService';

const labelsStore = useLabelsStore();

const props = defineProps<{
  groupId?: number;
  promotionId?: number;
  yearId?: number;
}>();

const emit = defineEmits(['select', 'successfullyAdded', 'successfullyEdited']);

const subgroupService = useSubgroupService();
const subgroups = ref<Item[] | undefined>();

const subgroupToEditId = ref<number | undefined>();

const isAddSubgroupPopupVisible = ref<boolean>(false);

const errorMessage = ref<string | undefined>();

const title = computed(() => {
  return labelsStore.getLabel('Demi-groupe');
});

onMounted(() => labelsStore.fetchLabels());

const showAddSubgroupPopup = () => (isAddSubgroupPopupVisible.value = true);
const hideAddSubgroupPopup = () => (isAddSubgroupPopupVisible.value = false);

const showEditSubgroupPopup = (subgroupId: number) => (subgroupToEditId.value = subgroupId);
const hideEditSubgroupPopup = () => (subgroupToEditId.value = undefined);

const showErrorPopup = (error: string) => (errorMessage.value = error);
const resetErrorMessage = () => (errorMessage.value = undefined);

const fetchSubgroups = (forceRefresh = false) => {
  subgroupService
    .getSubgroups(props.groupId, props.promotionId, props.yearId ?? 1, forceRefresh)
    .then((returnedSubgroups: Subgroup[]) => {
      const mapped = returnedSubgroups.map((subgroup) => ({
        ...subgroup,
        name: subgroup.name,
      }));
      if (subgroups.value && forceRefresh) {
        for (const current of subgroups.value) {
          if (!mapped.some((s) => s.id === current.id)) {
            mapped.push(current);
          }
        }
      }
      subgroups.value = mapped;
    })
    .catch(showErrorPopup);
};

watch(
  () => [props.groupId, props.promotionId, props.yearId],
  () => fetchSubgroups(),
  { immediate: true },
);

const handleSelect = (item: number) => {
  emit('select', item);
};

const handleAdd = () => {
  showAddSubgroupPopup();
};

const handleSuccessfullyAdded = (newSubgroup?: Subgroup) => {
  hideAddSubgroupPopup();
  if (newSubgroup && newSubgroup.id) {
    if (!subgroups.value) subgroups.value = [];
    if (!subgroups.value.some((s) => s.id === newSubgroup.id)) {
      subgroups.value.push({
        ...newSubgroup,
        name: newSubgroup.name,
      });
    }
  }
  fetchSubgroups(true);
  emit('successfullyAdded', newSubgroup);
};

const handleSuccessfullyEdited = (subgroup: Subgroup) => {
  hideEditSubgroupPopup();
  fetchSubgroups(true);
  emit('successfullyEdited', subgroup);
};
</script>

<template>
  <div class="subgroup-list-manager h-full w-full">
    <ListManager
      :title="title"
      has-add
      :can-add="!!groupId"
      :items="subgroups"
      @select="handleSelect"
      @edit="showEditSubgroupPopup"
      @add="handleAdd"
    />
    <AddSubgroupPopup
      v-if="isAddSubgroupPopupVisible"
      :group-id="groupId!"
      @successfully-added="handleSuccessfullyAdded"
      @cancel="hideAddSubgroupPopup"
    />
    <EditSubgroupPopup
      v-if="subgroupToEditId"
      :subgroup-id="subgroupToEditId"
      @successfully-edited="handleSuccessfullyEdited"
      @cancel="hideEditSubgroupPopup"
    />
    <ErrorPopup v-if="errorMessage" :message="errorMessage" @close="resetErrorMessage" />
  </div>
</template>
