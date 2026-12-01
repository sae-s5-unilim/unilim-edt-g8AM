<script setup lang="ts">
import { ref, computed, getCurrentInstance, watch } from 'vue';
import Filter from '@/ui/Filter.vue';
import SearchBar from '@/ui/SearchBar.vue';
import SelectionnableEditableButtonList from '@/ui/list/SelectionnableEditableButtonList.vue';
import { Item } from '@/types/models/utils';
import { Period } from '@/types/models/periods';

const props = defineProps<{
  title: string;
  periods?: Period[];
  items?: Item[];
  selectedItemsId?: number[];
  hasFilter?: boolean;
  hasAdd?: boolean;
  canAdd?: boolean;
  hasImport?: boolean;
}>();

const emit = defineEmits(['select', 'edit', 'add', 'delete']);

const selectedPeriodId = ref(0);

const searchValue = ref('');

const visibleItems = computed(() => {
  if (!props.items) return [];

  if (props.periods?.length) {
    const currentPeriodId = props.periods[selectedPeriodId.value]?.id;
    return props.items
      .filter((item) =>
        (item.periodIds ?? (item.period ? [item.period.id] : [])).includes(currentPeriodId ?? -1),
      )
      .filter(
        (item) => item?.name?.toLowerCase()?.includes(searchValue.value.toLowerCase()) ?? false,
      );
  }
  return props.items.filter(
    (item) => item?.name?.toLowerCase()?.includes(searchValue.value.toLowerCase()) ?? false,
  );
});

const hasListener = (eventName: string) => {
  const instance = getCurrentInstance();
  return !!instance!.vnode.props?.[`on${eventName[0].toUpperCase()}${eventName.slice(1)}`];
};

const handleSelect = hasListener('select')
  ? (itemId: number) => {
      emit('select', itemId);
    }
  : undefined;

const handleEdit = hasListener('edit')
  ? (itemId: number) => {
      emit('edit', itemId);
    }
  : undefined;

const handleDelete = hasListener('delete')
  ? (itemId: number) => {
      emit('delete', itemId);
    }
  : undefined;

const handleAdd = () => {
  emit('add');
};

const handleNextPeriod = () => {
  if (!props.periods?.length) return;
  selectedPeriodId.value =
    selectedPeriodId.value < props.periods.length - 1 ? selectedPeriodId.value + 1 : 0;
};

const handlePreviousPeriod = () => {
  if (!props.periods?.length) return;
  selectedPeriodId.value =
    selectedPeriodId.value === 0 ? props.periods.length - 1 : selectedPeriodId.value - 1;
};

const handleSearch = (event: Event) => {
  searchValue.value = (event.target as HTMLInputElement).value;
};

watch(
  () => props.periods?.length ?? 0,
  (length) => {
    if (!length) {
      selectedPeriodId.value = 0;
      return;
    }
    if (selectedPeriodId.value > length - 1) {
      selectedPeriodId.value = 0;
    }
  },
);

const shouldShowFilter = computed(() => (props.periods?.length ?? 0) > 0);
const selectedPeriodName = computed(() => props.periods?.[selectedPeriodId.value]?.name ?? '');
</script>

<template>
  <div class="list-manager card flex flex-col p-5 h-full">
    <h1 class="text-lg font-bold text-ink mb-3">{{ title }}</h1>
    <SearchBar
      placeholder="Rechercher..."
      :has-add
      :can-add
      :has-import
      class="mb-4"
      @input="handleSearch"
      @add-click="handleAdd"
    />

    <Filter
      v-if="shouldShowFilter"
      class="w-52 mb-4"
      has-border
      :selected-item-name="selectedPeriodName"
      @previous="handlePreviousPeriod"
      @next="handleNextPeriod"
    />

    <!-- Marge à droite : les cartes ne collent pas à la barre de défilement. -->
    <div class="overflow-y-auto scrollbar-visible flex-1 min-h-0 pr-2">
      <SelectionnableEditableButtonList
        v-if="visibleItems.length > 0"
        class="w-full"
        :items="visibleItems"
        :selected-items-id
        @select="handleSelect"
        @edit="handleEdit"
        @delete="handleDelete"
      />
      <div v-else class="flex items-center justify-center" style="min-height: 150px">
        <p class="text-sm text-ink-muted">Aucun élément trouvé</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scrollbar-visible {
  scrollbar-gutter: stable;
}

.scrollbar-visible::-webkit-scrollbar {
  width: 8px;
  display: block;
}

.scrollbar-visible::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.scrollbar-visible::-webkit-scrollbar-thumb {
  background: #9ca3af;
  border-radius: 5px;
}

.scrollbar-visible::-webkit-scrollbar-thumb:hover {
  background: #555;
}
</style>
