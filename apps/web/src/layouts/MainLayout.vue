<script setup lang="ts">
import Sidebar from '@/ui/navigation/Sidebar.vue';
import { sidebarMenuItems } from '@/config/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useLabelsStore } from '@/stores/labelsStore';
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import Icon from '@/ui/Icon.vue';
import { useServiceAccess } from '@/features/service/useServiceAccess';

const labelsStore = useLabelsStore();
const auth = useAuthStore();
const route = useRoute();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

const mobileMenuOpen = ref(false);
const { canSeeService } = useServiceAccess();

const menuItems = computed(() => {
  if (isReaderOrExtended.value) {
    return sidebarMenuItems.filter(
      (item) =>
        item.route === 'calendrier-previsionnel' ||
        item.route === 'timetable' ||
        item.route === 'profil' ||
        // Service : le responsable voit tout le monde, un enseignant son propre service (#389).
        (item.route === 'service' && canSeeService.value),
    );
  }
  return sidebarMenuItems;
});

const currentTitle = computed(() => {
  const currentRouteKey = route.path.split('/')[1] || '';
  const item = sidebarMenuItems.find((i) => i.route === currentRouteKey);
  return item ? labelsStore.getLabel(item.label) || item.label : 'Emploi du temps';
});

onMounted(() => {
  void labelsStore.fetchLabels();
});
</script>

<template>
  <div class="fixed inset-0 bg-slate-100 flex flex-col lg:flex-row overflow-hidden">
    <!-- Barre supérieure mobile / tablette (< lg) -->
    <header
      class="lg:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 shadow-sm z-20 flex-shrink-0"
    >
      <div class="flex items-center gap-2.5">
        <div
          class="w-8 h-8 rounded-lg bg-pink-100 flex items-center justify-center text-pink-700 font-bold text-sm"
        >
          EDT
        </div>
        <div class="flex flex-col">
          <span class="text-xs font-semibold text-ink-muted uppercase tracking-wider">Unilim</span>
          <span
            class="text-sm font-bold text-slate-800 leading-tight truncate max-w-[180px] sm:max-w-xs"
            >{{ currentTitle }}</span
          >
        </div>
      </div>

      <button
        type="button"
        class="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-300 transition-colors"
        aria-label="Ouvrir le menu de navigation"
        @click="mobileMenuOpen = !mobileMenuOpen"
      >
        <Icon :name="mobileMenuOpen ? 'X' : 'Menu'" :size="22" :stroke-width="2" />
      </button>
    </header>

    <!-- Overlay & Drawer mobile -->
    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="mobileMenuOpen"
        class="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden"
        @click="mobileMenuOpen = false"
      />
    </transition>

    <transition
      enter-active-class="transition duration-300 ease-out transform"
      enter-from-class="-translate-x-full"
      enter-to-class="translate-x-0"
      leave-active-class="transition duration-200 ease-in transform"
      leave-from-class="translate-x-0"
      leave-to-class="-translate-x-full"
    >
      <div
        v-if="mobileMenuOpen"
        class="fixed inset-y-0 left-0 w-72 bg-white shadow-2xl z-50 p-5 flex flex-col justify-between overflow-y-auto lg:hidden"
      >
        <div>
          <div class="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
            <div class="flex items-center gap-2">
              <span
                class="w-8 h-8 rounded-lg bg-pink-100 text-pink-700 flex items-center justify-center font-bold text-sm"
                >EDT</span
              >
              <span class="font-bold text-slate-800 text-base">Menu Principal</span>
            </div>
            <button
              type="button"
              class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              @click="mobileMenuOpen = false"
            >
              <Icon name="X" :size="20" />
            </button>
          </div>

          <Sidebar
            :items="menuItems"
            class="!my-0 !shadow-none !p-0 !w-full !border-0"
            @navigate="mobileMenuOpen = false"
          />
        </div>
      </div>
    </transition>

    <!-- Sidebar desktop (>= lg) -->
    <div class="hidden lg:flex items-center pl-3 flex-shrink-0 z-30">
      <Sidebar :items="menuItems" />
    </div>

    <!-- Zone de contenu principale -->
    <main
      class="flex-1 min-w-0 h-[calc(100vh-3.5rem)] lg:h-screen p-2.5 sm:p-4 lg:p-6 overflow-y-auto overflow-x-hidden"
    >
      <slot />
    </main>
  </div>
</template>

<style scoped>
main {
  scrollbar-gutter: stable;
}
</style>
