<script setup lang="ts">
import { errorText } from '@/composables/useErrorMessage';
import ListManager from '@/ui/list/ListManager.vue';
import { onMounted, computed, ref, watch } from 'vue';
import { useLabelsStore } from '@/stores/labelsStore';
import { Item } from '@/types/models/utils';
import { useGroupService } from '@/services/groups/groupService';
import AddGroupPopup from '@/features/groups/AddGroupPopup.vue';
import EditGroupPopup from '@/features/groups/EditGroupPopup.vue';
import ErrorPopup from '@/ui/popup/ErrorPopup.vue';
import { Group } from '@/types/models/groups';

const labelsStore = useLabelsStore();

const props = defineProps<{
  yearId?: number;
  promotionId?: number;
  selectedGroupId?: number;
  subgroupEditedTrigger?: number;
}>();

const emit = defineEmits(['select', 'successfullyAdded', 'successfullyEdited']);

const groupService = useGroupService();

const groups = ref<Group[] | undefined>();
const showArchived = ref(false);

const groupToEditId = ref<number | undefined>();

const isAddGroupPopupVisible = ref<boolean>(false);

const errorMessage = ref<string>();

const title = computed(() => {
  return labelsStore.getLabel('Groupe');
});

onMounted(() => labelsStore.fetchLabels());

const showAddGroupPopup = () => (isAddGroupPopupVisible.value = true);
const hideAddGroupPopup = () => (isAddGroupPopupVisible.value = false);

const showEditGroupPopup = (groupId: number) => (groupToEditId.value = groupId);
const hideEditGroupPopup = () => (groupToEditId.value = undefined);

const fetchGroups = (forceRefresh = false) => {
  groupService
    .getGroups(props.promotionId, props.yearId ?? 1, forceRefresh, true)
    .then((returnedGroups) => {
      groups.value = returnedGroups;
    })
    .catch((error: unknown) => {
      errorMessage.value = errorText(error);
    });
};

const archivedCount = computed(() => (groups.value ?? []).filter((g) => g.archived).length);

const visibleGroupItems = computed<Item[] | undefined>(() => {
  if (!groups.value) return undefined;
  return groups.value
    .filter((g) => showArchived.value || !g.archived)
    .map((g) => ({
      ...g,
      detail: g.archived ? 'Archivé' : undefined,
    }));
});

watch(
  () => [props.promotionId, props.yearId],
  () => fetchGroups(),
  { immediate: true },
);

watch(
  () => props.subgroupEditedTrigger,
  () => fetchGroups(true),
);

const handleSelect = (item: number) => {
  emit('select', item);
};

const handleAdd = () => {
  showAddGroupPopup();
};

const handleSuccessfullyAdded = (newGroup?: Group) => {
  hideAddGroupPopup();
  if (newGroup && newGroup.id) {
    if (!groups.value) groups.value = [];
    if (!groups.value.some((g) => g.id === newGroup.id)) {
      groups.value.push({
        ...newGroup,
        name: newGroup.name,
      });
    }
  }
  fetchGroups(true);
  emit('successfullyAdded', newGroup);
};

const handleSuccessfullyEdited = (group: Group) => {
  hideEditGroupPopup();
  fetchGroups(true);
  emit('successfullyEdited', group);
};

const resetErrorMessage = () => (errorMessage.value = undefined);
</script>

<template>
  <div class="group-list-manager h-full w-full flex flex-col gap-1.5">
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
      :can-add="!!promotionId"
      :items="visibleGroupItems"
      :selected-items-id="selectedGroupId ? [selectedGroupId] : undefined"
      @select="handleSelect"
      @edit="showEditGroupPopup"
      @add="handleAdd"
    />
    <AddGroupPopup
      v-if="isAddGroupPopupVisible"
      :promotion-id="promotionId!"
      @successfully-added="handleSuccessfullyAdded"
      @cancel="hideAddGroupPopup"
    />
    <EditGroupPopup
      v-if="groupToEditId"
      :group-id="groupToEditId"
      @successfully-edited="handleSuccessfullyEdited"
      @cancel="hideEditGroupPopup"
    />
    <ErrorPopup v-if="errorMessage" :message="errorMessage" @close="resetErrorMessage" />
  </div>
</template>
