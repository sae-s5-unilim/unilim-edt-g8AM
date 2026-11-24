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
const subgroups = ref<Subgroup[] | undefined>();
const showArchived = ref(false);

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
    .getSubgroups(props.groupId, props.promotionId, props.yearId ?? 1, forceRefresh, true)
    .then((returnedSubgroups: Subgroup[]) => {
      subgroups.value = returnedSubgroups;
    })
    .catch(showErrorPopup);
};

const archivedCount = computed(() => (subgroups.value ?? []).filter((s) => s.archived).length);

const visibleSubgroupItems = computed<Item[] | undefined>(() => {
  if (!subgroups.value) return undefined;
  return subgroups.value
    .filter((s) => showArchived.value || !s.archived)
    .map((s) => ({
      ...s,
      detail: s.archived ? 'Archivé' : undefined,
    }));
});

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
  <div class="subgroup-list-manager h-full w-full flex flex-col gap-1.5">
    <label
      v-if="archivedCount > 0"
      class="inline-flex items-center gap-1.5 self-end text-xs text-slate-600 cursor-pointer select-none"
    >
      <input v-model="showArchived" type="checkbox" class="rounded border-slate-300" />
      <span>Afficher les archivés ({{ archivedCount }})</span>
    </label>
    <ListManager
      class="flex-1 min-h-0"
      :title="title"
      has-add
      :can-add="!!groupId"
      :items="visibleSubgroupItems"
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
