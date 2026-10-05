<script setup lang="ts">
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

const groups = ref<Item[] | undefined>();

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
    .getGroups(props.promotionId, props.yearId ?? 1, forceRefresh)
    .then((returnedGroups) => {
      const mapped = returnedGroups.map((group) => ({
        ...group,
        name: group.name,
      }));
      if (groups.value && forceRefresh) {
        for (const current of groups.value) {
          if (!mapped.some((g) => g.id === current.id)) {
            mapped.push(current);
          }
        }
      }
      groups.value = mapped;
    })
    .catch((error) => {
      errorMessage.value = error;
    });
};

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
  <div class="group-list-manager h-full w-full">
    <ListManager
      :title="title"
      has-add
      :can-add="!!promotionId"
      :items="groups"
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
