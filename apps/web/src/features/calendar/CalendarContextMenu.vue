<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useCalendarStore } from '@/stores/calendar';
import { calendarActionsKey } from '@/features/calendar/calendarActions';
import { clampToViewport } from '@/features/calendar/popoverPosition';
import type { CalendarGroup } from '@/types/models/calendars';

/**
 * Menu du clic droit sur le calendrier prévisionnel : sur une case vide il propose l'ajout d'un
 * créneau, sur un créneau sa duplication dans la même case.
 */
const store = useCalendarStore();
const actions = inject(calendarActionsKey, null);

const data = computed(() => store.contextMenuData);
const menu = ref<HTMLElement | null>(null);
const position = ref({ left: 0, top: 0 });

interface MenuItem {
  label: string;
  hint?: string;
  run: () => void;
}

const groupLabel = (group: CalendarGroup): string => group.name ?? group.label ?? group.code ?? '';

const heading = computed(() => {
  const current = data.value;
  if (!current) return '';
  const group = groupLabel(current.groupData);
  return group ? `${current.type} · ${group}` : current.type;
});

const items = computed<MenuItem[]>(() => {
  const current = data.value;
  if (!current) return [];
  const { type, groupData, weekData, slot } = current;
  // L'ajout reste proposé sur un créneau : une case pleine n'a plus de zone vide où cliquer.
  const add: MenuItem = {
    label: 'Ajouter un créneau ici',
    hint: slot ? undefined : 'clic',
    run: () => store.showAddCalendarPopup({ type, groupData, weekData, teacherIds: [] }),
  };
  if (slot) {
    return [
      add,
      {
        label: 'Dupliquer dans cette case',
        hint: 'ou glisser',
        run: () => void actions?.copySlot(slot, { type, groupData, weekData }),
      },
    ];
  }
  return [add];
});

const close = (): void => store.hideContextMenu();

const choose = (item: MenuItem): void => {
  close();
  item.run();
};

const onPointerDown = (event: MouseEvent): void => {
  if (menu.value && !menu.value.contains(event.target as Node)) close();
};

const moveFocus = (step: 1 | -1): void => {
  const buttons = Array.from(menu.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  if (buttons.length === 0) return;
  const index = buttons.indexOf(document.activeElement as HTMLElement);
  buttons[(index + step + buttons.length) % buttons.length].focus();
};

watch(data, async (current) => {
  if (!current) return;
  position.value = { left: current.x, top: current.y };
  await nextTick();
  const element = menu.value;
  if (!element) return;
  position.value = clampToViewport(
    { x: current.x, y: current.y },
    { width: element.offsetWidth, height: element.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight },
  );
  element.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
});

watch(
  () => data.value !== null,
  (open) => {
    if (open) document.addEventListener('mousedown', onPointerDown, true);
    else document.removeEventListener('mousedown', onPointerDown, true);
  },
  { immediate: true },
);
onBeforeUnmount(() => document.removeEventListener('mousedown', onPointerDown, true));
</script>

<template>
  <Teleport to="body">
    <div
      v-if="data"
      ref="menu"
      role="menu"
      :aria-label="heading"
      class="fixed z-50 flex min-w-[15rem] flex-col rounded-card border border-slate-300 bg-white p-1.5 shadow-pop"
      :style="{ left: `${position.left}px`, top: `${position.top}px` }"
      @keydown.esc.stop="close"
      @keydown.down.prevent="moveFocus(1)"
      @keydown.up.prevent="moveFocus(-1)"
    >
      <div class="px-2.5 pb-1 pt-1.5 text-xs font-bold text-ink-muted">{{ heading }}</div>
      <button
        v-for="item in items"
        :key="item.label"
        type="button"
        role="menuitem"
        class="flex items-center justify-between gap-4 rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none"
        @click="choose(item)"
      >
        <span>{{ item.label }}</span>
        <span v-if="item.hint" class="text-xs text-ink-muted">{{ item.hint }}</span>
      </button>
    </div>
  </Teleport>
</template>
