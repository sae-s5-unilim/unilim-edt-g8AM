<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import IconButton from '@/ui/IconButton.vue';
import MenuItem from '@/ui/navigation/MenuItem.vue';
import { MenuItem as MenuItemType } from '@/types/models/utils';

defineProps<{
  items: MenuItemType[];
}>();

const route = useRoute();
const router = useRouter();
const closed = ref(false);

function toggleMenu() {
  closed.value = !closed.value;
}

const currentRoute = computed(() => route.path.split('/')[1] || '');
const currentPath = computed(() => route.path.split('/')[2] || '');

function navigateTo(itemRoute: string) {
  void router.push('/' + currentRoute.value + '/' + itemRoute);
}
</script>

<template>
  <nav
    :class="[
      'header-menu bg-white rounded-xl shadow-md p-2 sm:p-3 relative max-w-full overflow-x-auto md:overflow-visible transition-all duration-300 z-10',
      { closed },
    ]"
    aria-label="Sous-menu"
  >
    <ul class="flex items-center justify-start sm:justify-center gap-3 sm:gap-6 min-w-max px-2">
      <MenuItem
        v-for="item in items"
        :key="item.route"
        :item="item"
        :active="currentPath === item.route"
        @click="navigateTo(item.route)"
      />
    </ul>
    <IconButton
      class="toggle-button bg-white border border-slate-200 text-slate-700 shadow-sm absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 hidden md:flex"
      :icon-class="closed ? 'ChevronDown' : 'ChevronUp'"
      small
      title="Afficher / Masquer le sous-menu"
      @click="toggleMenu"
    />
  </nav>
</template>

<style scoped>
.header-menu {
  scrollbar-width: none;
}
.header-menu::-webkit-scrollbar {
  display: none;
}
.header-menu.closed {
  margin-top: -65px;
}
</style>
