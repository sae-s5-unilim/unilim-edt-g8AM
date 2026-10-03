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

const emit = defineEmits([
  'select',
  'successfullyAdded',
  'successfullyEdited',
  'successfullyDeleted',
]);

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

const formatSubgroupLabel = (subgroup: Subgroup) => {
  return subgroup.name;
};

const fetchSubgroups = () => {
  subgroupService
    .getSubgroups(props.groupId, props.promotionId, props.yearId ?? 1)
    .then((returnedSubgroups: Subgroup[]) => {
      subgroups.value = returnedSubgroups.map((subgroup) => ({
        ...subgroup,
        displayName: formatSubgroupLabel(subgroup),
        name: subgroup.name, // Preserve original name
      }));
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

const handleSuccessfullyAdded = () => {
  hideAddSubgroupPopup();
  fetchSubgroups();
  emit('successfullyAdded');
};

const handleSuccessfullyEdited = (subgroup: Subgroup) => {
  hideEditSubgroupPopup();
  fetchSubgroups();
  emit('successfullyEdited', subgroup);
};

const handleSuccessfullyDeleted = (id: number) => {
  hideEditSubgroupPopup();
  fetchSubgroups();
  emit('successfullyDeleted', id);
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
      @successfully-deleted="handleSuccessfullyDeleted"
      @cancel="hideEditSubgroupPopup"
    />
    <ErrorPopup v-if="errorMessage" :message="errorMessage" @close="resetErrorMessage" />
  </div>
</template>
