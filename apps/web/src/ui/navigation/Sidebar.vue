<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import MenuItem from '@/ui/navigation/MenuItem.vue';
import IconButton from '@/ui/IconButton.vue';
import { MenuItem as MenuItemType } from '@/types/models/utils';
import { useAuthStore } from '@/stores/authStore';

defineProps<{
  items: MenuItemType[];
}>();

const emit = defineEmits<{
  (e: 'navigate'): void;
}>();

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

/** Ferme la session côté API, puis ramène à l'écran de connexion. */
async function logout() {
  await auth.logout();
  await router.push('/login');
}

const closed = ref(false);

function toggleSidebar() {
  closed.value = !closed.value;
}

function handleNavigate(path: string) {
  emit('navigate');
  void router.push('/' + path);
}

const currentPath = computed(() => route.path.split('/')[1] || '');
</script>

<template>
  <aside
    :class="[
      'sidebar bg-white shadow-xl my-auto rounded-2xl relative transition-all duration-300 w-32 flex flex-col justify-between max-h-[calc(100vh-2rem)] z-30',
      { closed },
    ]"
    aria-label="Navigation principale"
  >
    <div
      class="sidebar-content flex-1 w-full flex flex-col justify-between overflow-y-auto overflow-x-hidden p-2 sm:p-3"
    >
      <ul class="flex flex-col items-center justify-center gap-4 py-2">
        <MenuItem
          v-for="item in items"
          :key="item.route"
          :item="item"
          :active="currentPath === item.route"
          @select="handleNavigate(item.route)"
        />
      </ul>

      <div class="pt-3 border-t border-slate-100 flex flex-col items-center">
        <MenuItem
          :item="{ iconClass: 'Power', label: 'Déconnexion', route: 'logout' }"
          :active="false"
          @select="logout"
        />
      </div>
    </div>

    <!-- Toggle button for desktop collapse -->
    <IconButton
      class="toggle-button bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 absolute -right-3.5 top-6 shadow-md hidden lg:flex rounded-full z-40 transition-transform hover:scale-105"
      :icon-class="closed ? 'ChevronRight' : 'ChevronLeft'"
      small
      title="Réduire / Agrandir le menu"
      @click="toggleSidebar"
    />
  </aside>
</template>

<style scoped>
.sidebar-content {
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}
.sidebar-content::-webkit-scrollbar {
  width: 4px;
}
.sidebar-content::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 4px;
}
.sidebar.closed {
  margin-left: -110px;
}
</style>
