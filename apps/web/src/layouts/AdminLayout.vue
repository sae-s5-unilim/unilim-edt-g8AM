<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute } from 'vue-router';
import HeaderMenu from '@/ui/navigation/HeaderMenu.vue';
import { sidebarMenuItems } from '@/config/navigation';
import MainLayout from '@/layouts/MainLayout.vue';
import AddYearPopup from '@/features/years/AddYearPopup.vue';
import IconButton from '@/ui/IconButton.vue';
import Filter from '@/ui/Filter.vue';
import { useYearsStore } from '@/stores/yearsStore';
import { useAuthStore } from '@/stores/authStore';

const auth = useAuthStore();
const yearsStore = useYearsStore();
const route = useRoute();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

const currentPath = computed(() => route.path.split('/')[1] || '');
const showAddYearPopup = ref(false);

const selectedYear = computed(() => yearsStore.selectedYear);

const handlePreviousYear = () => {
  yearsStore.selectPrevious();
};

const handleNextYear = () => {
  yearsStore.selectNext();
};

const getCurrentSubmenu = () => {
  const currentItem = sidebarMenuItems.find((item) => item.route === currentPath.value);
  return currentItem?.submenu;
};

const handleAddYear = () => {
  showAddYearPopup.value = true;
};

const handleYearAdded = () => {
  showAddYearPopup.value = false;
  void yearsStore.fetchYears(true);
};

onMounted(() => {
  void yearsStore.fetchYears();
});
</script>

<template>
  <MainLayout>
    <div class="flex flex-col gap-3 sm:gap-5 h-full min-h-0">
      <div
        class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 sm:px-2 pt-0 flex-shrink-0"
      >
        <div class="flex-1 min-w-0 max-w-full overflow-x-auto">
          <HeaderMenu
            v-if="!isReaderOrExtended && getCurrentSubmenu()"
            :items="getCurrentSubmenu()!"
          />
        </div>
        <div class="flex items-center gap-2 sm:gap-3 flex-shrink-0 self-end sm:self-auto">
          <Filter
            :selected-item-name="selectedYear"
            :has-border="true"
            @previous="handlePreviousYear"
            @next="handleNextYear"
          />
          <IconButton
            v-if="!isReaderOrExtended"
            icon-class="Plus"
            bg-color="#FFD8E4"
            icon-color="black"
            :small="false"
            :style="{
              borderRadius: '8px',
              height: '42px',
              width: '42px',
              padding: '0',
            }"
            title="Ajouter une année"
            @click="handleAddYear"
          />
        </div>
      </div>
      <div class="content w-full flex-1 min-h-0 overflow-y-auto">
        <slot />
      </div>
    </div>
  </MainLayout>

  <AddYearPopup
    v-if="showAddYearPopup"
    :show="showAddYearPopup"
    @close="showAddYearPopup = false"
    @add="handleYearAdded"
  />
</template>
