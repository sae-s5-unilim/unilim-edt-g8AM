<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import HeaderMenu from '@/ui/navigation/HeaderMenu.vue';
import MainLayout from '@/layouts/MainLayout.vue';
import { sidebarMenuItems } from '@/config/navigation';

const route = useRoute();
const currentPath = computed(() => route.path.split('/')[1] || '');

const getCurrentSubmenu = () => {
  const currentItem = sidebarMenuItems.find((item) => item.route === currentPath.value);
  return currentItem?.submenu;
};
</script>

<template>
  <MainLayout>
    <div class="flex flex-col gap-3 sm:gap-5 h-full min-h-0">
      <div
        v-if="getCurrentSubmenu()"
        class="flex justify-start sm:justify-center items-center px-1 flex-shrink-0 max-w-full overflow-x-auto"
      >
        <HeaderMenu :items="getCurrentSubmenu()!" />
      </div>
      <div class="content w-full flex-1 min-h-0 overflow-y-auto">
        <slot />
      </div>
    </div>
  </MainLayout>
</template>

<style scoped>
.content {
  scrollbar-gutter: stable;
}
</style>
