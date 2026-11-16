<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Icon from '@/ui/Icon.vue';
import { MenuItem as MenuItemType } from '@/types/models/utils';
import { useAuthStore } from '@/stores/authStore';
import { useLabelsStore } from '@/stores/labelsStore';

/**
 * Rail de navigation fixe à gauche (maquette) : toujours visible, rien ne se replie. Les
 * sous-pages d'une section sont des onglets sous le titre de la page (SectionTabs).
 */
defineProps<{ items: MenuItemType[] }>();

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const labelsStore = useLabelsStore();

const currentSection = computed(() => route.path.split('/')[1] || '');
const label = (item: MenuItemType): string => labelsStore.getLabel(item.label) || item.label;

async function logout(): Promise<void> {
  await auth.logout();
  await router.push('/login');
}
</script>

<template>
  <nav
    class="flex h-full w-[88px] flex-none flex-col items-stretch gap-1 border-r border-slate-200 bg-white px-2 py-3"
    aria-label="Navigation principale"
  >
    <img src="@/assets/logo-iut.png" alt="IUT du Limousin" class="mx-auto mb-3 w-14" />
    <RouterLink
      v-for="item in items"
      :key="item.route"
      :to="'/' + item.route"
      :aria-current="currentSection === item.route ? 'page' : undefined"
      :class="[
        'relative flex flex-col items-center gap-1 rounded-ctl px-1 py-[9px] text-center text-[11.5px] font-semibold leading-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500',
        currentSection === item.route
          ? 'bg-brand-tint text-pink-900 before:absolute before:-left-2 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r before:bg-brand-ink'
          : 'text-ink-muted hover:bg-slate-100 hover:text-ink',
      ]"
    >
      <Icon :name="item.iconClass" :size="20" color="currentColor" />
      <span class="break-words">{{ label(item) }}</span>
    </RouterLink>
    <div class="flex-1"></div>
    <button
      type="button"
      class="flex flex-col items-center gap-1 rounded-ctl px-1 py-[9px] text-[11.5px] font-semibold text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
      @click="logout"
    >
      <Icon name="Power" :size="20" color="currentColor" />
      <span>Déconnexion</span>
    </button>
  </nav>
</template>
