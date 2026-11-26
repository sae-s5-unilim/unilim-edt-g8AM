<!--
/**
 * @component WeekPicker
 * @description Sélecteur de semaine de l'emploi du temps : chevrons précédent/suivant, et le
 * libellé ouvre la liste de toutes les semaines (recherche par nom, date ou mois, bouton
 * « Cette semaine », repères des cours posés ou en attente).
 */
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import Icon from '@/ui/Icon.vue';
import { useDialogEscape } from '@/ui/popup/dialogStack';
import type { DatedWeek } from './currentWeek';
import { searchWeeks, shortDate, weekRows, type Vacation } from './weekPicker';

export interface PickerWeek extends DatedWeek {
  id: number;
}

/** Repère d'une semaine : cours posés, ou au moins un cours en attente. */
export type WeekMarker = 'placed' | 'waiting';

const props = defineProps<{
  weeks: PickerWeek[];
  /** Indice de la semaine affichée. */
  modelValue: number;
  /** Libellé de la semaine affichée (« Semaine 11 (25/11 au 30/11) »). */
  label: string;
  /** Indice de la semaine en cours ; -1 quand l'année affichée n'est pas en cours. */
  currentIndex: number;
  vacations: Vacation[];
  /** Repères par identifiant de semaine ; `null` tant qu'ils ne sont pas chargés. */
  markers: Record<number, WeekMarker> | null;
  /** Vue d'un enseignant : les repères disent où il a cours, sans cours en attente. */
  teacherMarkers?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [index: number];
  /** Le panneau s'ouvre : le moment de recharger les repères. */
  open: [];
}>();

const isOpen = ref(false);
const query = ref('');
const activeIndex = ref(-1);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);
const listbox = ref<HTMLElement | null>(null);
const listId = `semaines-${Math.random().toString(36).slice(2, 8)}`;

const search = computed(() => searchWeeks(props.weeks, query.value, props.vacations));
const rows = computed(() =>
  weekRows(props.weeks, search.value.indices, props.vacations, query.value.trim() === ''),
);
const optionId = (index: number) => `${listId}-${index}`;

function markerOf(week: PickerWeek): { className: string; label: string } {
  const marker = props.markers?.[week.id];
  if (marker === 'waiting') return { className: 'bg-amber-500', label: 'Cours en attente' };
  if (marker === 'placed') {
    return {
      className: 'bg-success-line',
      label: props.teacherMarkers ? 'Vous avez cours' : 'EDT placé',
    };
  }
  return { className: 'border-[1.5px] border-slate-300', label: 'Aucun cours placé' };
}

function select(index: number): void {
  if (index < 0 || index >= props.weeks.length) return;
  emit('update:modelValue', index);
}

function scrollActive(block: ScrollLogicalPosition): void {
  void nextTick(() => {
    const element = listbox.value?.querySelector<HTMLElement>(`#${optionId(activeIndex.value)}`);
    element?.scrollIntoView({ block });
  });
}

function open(): void {
  isOpen.value = true;
  query.value = '';
  activeIndex.value = props.modelValue;
  emit('open');
  void nextTick(() => searchInput.value?.focus());
  scrollActive('center');
}

function close(returnFocus = true): void {
  if (!isOpen.value) return;
  isOpen.value = false;
  if (returnFocus) trigger.value?.focus();
}

function choose(index: number): void {
  select(index);
  close();
}

function moveActive(step: number): void {
  const indices = search.value.indices;
  if (indices.length === 0) return;
  const position = indices.indexOf(activeIndex.value);
  const next = position === -1 ? 0 : Math.min(Math.max(position + step, 0), indices.length - 1);
  activeIndex.value = indices[next]!;
  scrollActive('nearest');
}

function onSearchKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    moveActive(event.key === 'ArrowDown' ? 1 : -1);
  } else if (event.key === 'Enter' && search.value.indices.includes(activeIndex.value)) {
    event.preventDefault();
    choose(activeIndex.value);
  }
}

watch(query, () => {
  const indices = search.value.indices;
  if (!indices.includes(activeIndex.value)) activeIndex.value = indices[0] ?? -1;
});

useDialogEscape(isOpen, () => close());

function onPointerDown(event: PointerEvent): void {
  if (root.value && !root.value.contains(event.target as Node)) close(false);
}
watch(isOpen, (value) => {
  if (value) document.addEventListener('pointerdown', onPointerDown);
  else document.removeEventListener('pointerdown', onPointerDown);
});
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown));

const arrowClass =
  'flex h-full w-[34px] flex-none items-center justify-center text-ink-muted hover:bg-slate-100 hover:text-ink first:rounded-l-[7px] last:rounded-r-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent';
</script>

<template>
  <div ref="root" class="relative">
    <div
      role="group"
      aria-label="Semaine"
      class="inline-flex h-9 items-stretch rounded-ctl border border-slate-300 bg-white"
    >
      <button
        type="button"
        :class="arrowClass"
        aria-label="Semaine précédente"
        :disabled="modelValue <= 0"
        @click="select(modelValue - 1)"
      >
        <Icon name="ChevronLeft" :size="16" color="currentColor" />
      </button>
      <button
        ref="trigger"
        type="button"
        class="flex min-w-24 items-center justify-center gap-1.5 border-x border-transparent px-2 text-[13.5px] font-semibold text-ink hover:border-slate-200 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
        :class="{ 'border-slate-200 bg-slate-100': isOpen }"
        aria-haspopup="dialog"
        :aria-expanded="isOpen"
        :aria-label="`${label}, choisir une autre semaine`"
        @click="isOpen ? close() : open()"
      >
        <Icon name="CalendarDays" :size="16" color="currentColor" class="text-ink-muted" />
        <span class="whitespace-nowrap">{{ label }}</span>
        <Icon name="ChevronDown" :size="16" color="currentColor" class="text-ink-muted" />
      </button>
      <button
        type="button"
        :class="arrowClass"
        aria-label="Semaine suivante"
        :disabled="modelValue >= weeks.length - 1"
        @click="select(modelValue + 1)"
      >
        <Icon name="ChevronRight" :size="16" color="currentColor" />
      </button>
    </div>

    <div
      v-if="isOpen"
      role="dialog"
      aria-label="Choisir une semaine"
      class="absolute left-0 top-full z-40 mt-2 flex w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-card border border-slate-300 bg-white shadow-pop sm:left-auto sm:right-0"
    >
      <div class="flex items-center gap-2 border-b border-slate-200 p-2.5">
        <label
          class="flex h-9 min-w-0 flex-1 cursor-text items-center gap-2 rounded-ctl border border-slate-300 bg-white px-2.5 text-slate-400 focus-within:border-indigo-500 focus-within:text-ink-muted focus-within:ring-2 focus-within:ring-indigo-500/20"
        >
          <Icon name="Search" :size="16" color="currentColor" />
          <input
            ref="searchInput"
            v-model="query"
            type="text"
            role="combobox"
            autocomplete="off"
            spellcheck="false"
            placeholder="S12, 12/03 ou mars…"
            aria-label="Chercher une semaine par son nom, une date ou un mois"
            aria-expanded="true"
            :aria-controls="listId"
            :aria-activedescendant="activeIndex >= 0 ? optionId(activeIndex) : undefined"
            class="h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-sm font-medium text-ink outline-none placeholder:font-normal placeholder:text-slate-400 focus:ring-0"
            @keydown="onSearchKeydown"
          />
        </label>
        <button
          v-if="currentIndex >= 0"
          type="button"
          class="btn btn-sm"
          :disabled="currentIndex === modelValue"
          @click="choose(currentIndex)"
        >
          Cette semaine
        </button>
      </div>

      <ul
        :id="listId"
        ref="listbox"
        role="listbox"
        aria-label="Semaines de l'année"
        class="max-h-[340px] overflow-y-auto p-1"
      >
        <li
          v-if="search.message"
          role="presentation"
          class="px-2 pb-1 pt-2 text-[13px] text-ink-muted"
        >
          {{ search.message }}
        </li>
        <template
          v-for="row in rows"
          :key="row.kind === 'week' ? `s${row.index}` : `${row.kind}-${row.label}`"
        >
          <li
            v-if="row.kind === 'month'"
            role="presentation"
            class="sticky -top-1 bg-white px-2 pb-1 pt-2.5 text-[11.5px] font-bold uppercase tracking-wider text-ink-muted"
          >
            {{ row.label }}
          </li>
          <li
            v-else-if="row.kind === 'vacation'"
            role="presentation"
            class="mx-2 my-0.5 rounded-md bg-slate-100 px-2 py-0.5 text-xs italic text-ink-muted"
          >
            {{ row.label }}
          </li>
          <li
            v-else
            :id="optionId(row.index)"
            role="option"
            :aria-selected="row.index === modelValue"
            class="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm"
            :class="[
              row.index === modelValue ? 'bg-brand-tint' : 'hover:bg-slate-100',
              row.index === activeIndex && row.index !== modelValue ? 'bg-slate-100' : '',
              row.index === activeIndex
                ? 'outline outline-1 -outline-offset-1 outline-slate-300'
                : '',
            ]"
            @pointerdown.prevent
            @click="choose(row.index)"
          >
            <span class="w-4 text-brand-ink">
              <Icon v-if="row.index === modelValue" name="Check" :size="16" color="currentColor" />
            </span>
            <span class="w-9 font-bold tabular-nums">S{{ weeks[row.index]!.week_number }}</span>
            <span class="flex-1 tabular-nums text-ink-muted">
              <template v-if="weeks[row.index]!.startDate && weeks[row.index]!.endDate">
                {{ shortDate(weeks[row.index]!.startDate!) }} au
                {{ shortDate(weeks[row.index]!.endDate!) }}
              </template>
            </span>
            <span
              v-if="row.index === currentIndex"
              class="whitespace-nowrap rounded-full border border-slate-300 bg-white px-1.5 text-[11.5px] font-medium leading-[18px] text-ink-muted"
            >
              Cette semaine
            </span>
            <span
              v-if="markers"
              role="img"
              class="h-2 w-2 flex-none rounded-full"
              :class="markerOf(weeks[row.index]!).className"
              :title="markerOf(weeks[row.index]!).label"
              :aria-label="markerOf(weeks[row.index]!).label"
            />
          </li>
        </template>
        <li
          v-if="search.indices.length === 0 && !search.message"
          role="presentation"
          class="px-2 py-2.5 text-[13px] text-ink-muted"
        >
          Aucune semaine ne correspond. Essayez « S12 », « 12/03 » ou « mars ».
        </li>
      </ul>

      <div
        v-if="markers"
        class="flex flex-wrap gap-x-3.5 gap-y-1 border-t border-slate-200 px-3 py-2 text-xs text-ink-muted"
      >
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2 w-2 rounded-full bg-success-line" />
          {{ teacherMarkers ? 'Vous avez cours' : 'EDT placé' }}
        </span>
        <span v-if="!teacherMarkers" class="inline-flex items-center gap-1.5">
          <span class="h-2 w-2 rounded-full bg-amber-500" />
          Cours en attente
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2 w-2 rounded-full border-[1.5px] border-slate-300" />
          Aucun cours placé
        </span>
      </div>
    </div>
  </div>
</template>
