<script setup lang="ts">
import { ref, computed, useId } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Icon from '@/ui/Icon.vue';
import MenuItem from '@/ui/navigation/MenuItem.vue';
import { MenuItem as MenuItemType } from '@/types/models/utils';

defineProps<{
  items: MenuItemType[];
}>();

const route = useRoute();
const router = useRouter();
const closed = ref(false);
const listId = useId();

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
  <!--
    Replié, le sous-menu se réduit vraiment à zéro (rangée de grille à 0fr) au lieu d'être
    poussé vers le haut par une marge négative fixe, qui laissait dépasser libellés et icônes.
    Le chevron est sous la carte, sans recouvrir de libellé.
  -->
  <nav class="header-menu relative max-w-full z-10 pb-3" :class="{ closed }" aria-label="Sous-menu">
    <div
      :id="listId"
      class="grid transition-[grid-template-rows] duration-300 ease-out"
      :style="{ gridTemplateRows: closed ? '0fr' : '1fr' }"
    >
      <div class="min-h-0 overflow-hidden">
        <div
          class="card overflow-x-auto md:overflow-visible p-2 sm:p-3"
          :inert="closed || undefined"
        >
          <ul
            class="flex items-center justify-start sm:justify-center gap-3 sm:gap-6 min-w-max px-2"
          >
            <MenuItem
              v-for="item in items"
              :key="item.route"
              :item="item"
              :active="currentPath === item.route"
              @click="navigateTo(item.route)"
            />
          </ul>
        </div>
      </div>
    </div>
    <button
      type="button"
      class="toggle-button absolute left-1/2 bottom-0 -translate-x-1/2 hidden md:inline-flex h-6 w-10 items-center justify-center rounded-b-ctl border border-t-0 border-slate-200 bg-white text-slate-600 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
      :aria-expanded="!closed"
      :aria-controls="listId"
      :aria-label="closed ? 'Afficher le sous-menu' : 'Masquer le sous-menu'"
      :title="closed ? 'Afficher le sous-menu' : 'Masquer le sous-menu'"
      @click="toggleMenu"
    >
      <Icon :name="closed ? 'ChevronDown' : 'ChevronUp'" :size="16" color="currentColor" />
    </button>
  </nav>
</template>

<style scoped>
.header-menu .card {
  scrollbar-width: none;
}
.header-menu .card::-webkit-scrollbar {
  display: none;
}
</style>
