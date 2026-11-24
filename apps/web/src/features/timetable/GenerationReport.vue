<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import type { EdtEvent } from '@/types/models/edt';
import {
  buildGenerationReport,
  type CourseRow,
  type GenerationError,
  type ReportAction,
  type ReportPermissions,
} from './generationReport';

/**
 * Panneau affiché après une génération : les erreurs générales en tête, puis un cours non placé
 * par ligne, avec son motif et un menu « Agir » qui renvoie vers sa carte de la zone d'attente.
 */
const props = defineProps<{
  error: GenerationError;
  stagedEvents: EdtEvent[];
  permissions: ReportPermissions;
}>();

const emit = defineEmits<{
  close: [];
  edit: [event: EdtEvent];
  show: [event: EdtEvent];
  postpone: [event: EdtEvent];
}>();

const report = computed(() =>
  buildGenerationReport(props.error, props.stagedEvents, props.permissions),
);

const ACTION_LABELS: Record<ReportAction, string> = {
  edit: 'Modifier le cours',
  show: "Voir dans la zone d'attente",
  postpone: 'Reporter à une autre semaine…',
};

const openKey = ref<string | null>(null);
const menuRoot = ref<HTMLElement | null>(null);
const toggleButtons = new Map<string, HTMLElement>();

const setToggleButton = (key: string, element: unknown): void => {
  if (element instanceof HTMLElement) toggleButtons.set(key, element);
  else toggleButtons.delete(key);
};

// Un seul menu est ouvert à la fois : il est l'unique élément relié ici.
const setMenuRoot = (element: unknown): void => {
  menuRoot.value = element instanceof HTMLElement ? element : null;
};

const menuItems = (): HTMLElement[] =>
  Array.from(menuRoot.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

const closeMenu = (restoreFocus = false): void => {
  const key = openKey.value;
  openKey.value = null;
  if (restoreFocus && key) toggleButtons.get(key)?.focus();
};

const toggleMenu = async (row: CourseRow): Promise<void> => {
  if (row.actions.length === 0) return;
  if (openKey.value === row.key) {
    closeMenu();
    return;
  }
  openKey.value = row.key;
  await nextTick();
  menuItems()[0]?.focus();
};

const moveFocus = (step: 1 | -1): void => {
  const items = menuItems();
  if (items.length === 0) return;
  const index = items.indexOf(document.activeElement as HTMLElement);
  items[(index + step + items.length) % items.length].focus();
};

const choose = (row: CourseRow, action: ReportAction): void => {
  closeMenu();
  if (!row.event) return;
  if (action === 'edit') emit('edit', row.event);
  else if (action === 'show') emit('show', row.event);
  else emit('postpone', row.event);
};

const onPointerDown = (event: MouseEvent): void => {
  const target = event.target as Node;
  const toggle = openKey.value ? toggleButtons.get(openKey.value) : undefined;
  if (menuRoot.value?.contains(target) || toggle?.contains(target)) return;
  closeMenu();
};

watch(openKey, (key) => {
  if (key) document.addEventListener('mousedown', onPointerDown, true);
  else document.removeEventListener('mousedown', onPointerDown, true);
});

// Une ligne qui disparaît (cours placé, sélection changée) ne garde pas son menu ouvert.
watch(report, (current) => {
  if (openKey.value && !current?.courseRows.some((row) => row.key === openKey.value)) {
    closeMenu();
  }
});

onBeforeUnmount(() => document.removeEventListener('mousedown', onPointerDown, true));
</script>

<template>
  <section
    v-if="report"
    class="border-b border-amber-200 bg-amber-50 px-6 py-4 text-sm text-ink"
    aria-labelledby="generation-report-title"
  >
    <div class="flex flex-wrap items-center gap-2">
      <h2 id="generation-report-title" class="text-base font-semibold text-ink">
        {{ report.title }}
      </h2>
      <span
        v-if="report.placedBadge"
        class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
      >
        {{ report.placedBadge }}
      </span>
      <span
        v-if="report.unplacedBadge"
        class="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900"
      >
        {{ report.unplacedBadge }}
      </span>
      <button type="button" class="btn btn-ghost btn-sm ml-auto" @click="emit('close')">
        Fermer
      </button>
    </div>

    <ul v-if="report.generalRows.length > 0" class="mt-3 flex flex-col gap-1.5">
      <li v-for="row in report.generalRows" :key="row.key">
        <span class="font-semibold">{{ row.label }} :</span>{{ ' '
        }}<span class="text-amber-800">{{ row.reason }}</span>
      </li>
    </ul>

    <ul
      v-if="report.courseRows.length > 0"
      class="mt-3 flex flex-col divide-y divide-amber-200 rounded-card border border-amber-200 bg-white/70"
    >
      <li
        v-for="row in report.courseRows"
        :key="row.key"
        class="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2"
      >
        <div class="min-w-0 flex-1">
          <p class="font-semibold text-ink">{{ row.label }}</p>
          <p class="text-amber-800">{{ row.reason }}</p>
        </div>
        <div class="relative">
          <button
            :ref="(element) => setToggleButton(row.key, element)"
            type="button"
            class="btn btn-sm"
            :class="row.actions.length === 0 && 'cursor-not-allowed opacity-50'"
            aria-haspopup="menu"
            :aria-expanded="openKey === row.key"
            :aria-disabled="row.actions.length === 0 || undefined"
            :title="row.unavailableReason ?? undefined"
            @click="toggleMenu(row)"
            @keydown.down.prevent="openKey === row.key ? moveFocus(1) : toggleMenu(row)"
            @keydown.esc="openKey === row.key && closeMenu(true)"
          >
            Agir <span aria-hidden="true">▾</span>
            <span v-if="row.unavailableReason" class="sr-only">
              : {{ row.unavailableReason }}
            </span>
          </button>
          <div
            v-if="openKey === row.key"
            :ref="setMenuRoot"
            role="menu"
            :aria-label="`Actions pour ${row.label}`"
            class="absolute right-0 top-full z-30 mt-1 flex min-w-[15rem] flex-col rounded-card border border-slate-300 bg-white p-1.5 shadow-pop"
            @keydown.esc.stop.prevent="closeMenu(true)"
            @keydown.tab="closeMenu()"
            @keydown.down.prevent="moveFocus(1)"
            @keydown.up.prevent="moveFocus(-1)"
          >
            <button
              v-for="action in row.actions"
              :key="action"
              type="button"
              role="menuitem"
              class="rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none"
              @click="choose(row, action)"
            >
              {{ ACTION_LABELS[action] }}
            </button>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>
