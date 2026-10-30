<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { MenuItem as MenuItemType } from '@/types/models/utils';
import { useLabelsStore } from '@/stores/labelsStore';

/**
 * Onglets soulignés des sous-pages d'une section (maquette), sous le titre de la page. Ils
 * remplacent le sous-menu en carte qui se repliait vers le haut. Rien ne se replie : sur petit
 * écran, la rangée défile horizontalement et l'onglet actif est ramené dans la vue.
 */
defineProps<{ items: MenuItemType[] }>();

const route = useRoute();
const labelsStore = useLabelsStore();
const section = computed(() => route.path.split('/')[1] || '');
const current = computed(() => route.path.split('/')[2] || '');
const label = (item: MenuItemType): string => labelsStore.getLabel(item.label) || item.label;

const scroller = ref<HTMLElement | null>(null);
watch(
  current,
  async () => {
    await nextTick();
    const active = scroller.value?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!scroller.value || !active) return;
    const { offsetLeft, offsetWidth } = active;
    const { scrollLeft, clientWidth } = scroller.value;
    if (offsetLeft < scrollLeft) scroller.value.scrollLeft = offsetLeft;
    else if (offsetLeft + offsetWidth > scrollLeft + clientWidth) {
      scroller.value.scrollLeft = offsetLeft + offsetWidth - clientWidth;
    }
  },
  { immediate: true },
);
</script>

<template>
  <nav ref="scroller" aria-label="Sous-pages" class="section-tabs relative overflow-x-auto">
    <ul class="flex min-w-max gap-[22px] border-b border-slate-200">
      <li v-for="item in items" :key="item.route">
        <RouterLink
          :to="`/${section}/${item.route}`"
          :aria-current="current === item.route ? 'page' : undefined"
          :class="[
            '-mb-px inline-flex h-[38px] items-center border-b-2 px-0.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500',
            current === item.route
              ? 'border-brand-ink text-pink-900'
              : 'border-transparent text-ink-muted hover:text-ink',
          ]"
        >
          {{ label(item) }}
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.section-tabs {
  scrollbar-width: none;
}
.section-tabs::-webkit-scrollbar {
  display: none;
}
</style>
