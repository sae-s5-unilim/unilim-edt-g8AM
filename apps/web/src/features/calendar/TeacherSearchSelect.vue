<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue';
import { filterTeacherOptions, type TeacherOption } from '@/features/calendar/teacherPicker';

/**
 * Ajout d'un enseignant par recherche (nom ou initiales), avec les derniers enseignants choisis en
 * pastilles à un clic. Chaque choix est émis (`pick`) et le champ se vide pour en ajouter un autre.
 * La liste de résultats s'affiche dans le flux de la page : la fenêtre parente ne la rogne pas.
 */
const props = defineProps<{
  options: TeacherOption[];
  /** Enseignants déjà choisis : ils ne sont plus proposés. */
  excludedIds: number[];
  recentIds: number[];
  disabled?: boolean;
  loading?: boolean;
  /** Identifiant du champ de recherche, pour qu'un libellé `for` le désigne. */
  inputId?: string;
}>();

const emit = defineEmits<{ pick: [id: number] }>();

const listId = useId();
const query = ref('');
const open = ref(false);
const activeIndex = ref(0);

const available = computed(() =>
  props.options.filter((option) => !props.excludedIds.includes(option.id)),
);
const results = computed(() => filterTeacherOptions(available.value, query.value));
const recentChoices = computed(() =>
  props.recentIds
    .map((id) => available.value.find((option) => option.id === id))
    .filter((option): option is TeacherOption => option !== undefined),
);

const optionId = (index: number) => `${listId}-${index}`;

function pick(option: TeacherOption) {
  emit('pick', option.id);
  query.value = '';
  activeIndex.value = 0;
  open.value = false;
}

function onInput(event: Event) {
  query.value = (event.target as HTMLInputElement).value;
  open.value = true;
  activeIndex.value = 0;
}

async function moveActive(step: number) {
  open.value = true;
  activeIndex.value = Math.max(0, Math.min(activeIndex.value + step, results.value.length - 1));
  await nextTick();
  document.getElementById(optionId(activeIndex.value))?.scrollIntoView({ block: 'nearest' });
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    void moveActive(1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    void moveActive(-1);
  } else if (event.key === 'Enter' && open.value) {
    // Dans un formulaire, Entrée enverrait le formulaire : ici elle choisit l'enseignant.
    event.preventDefault();
    const option = results.value[activeIndex.value];
    if (option) pick(option);
  } else if (event.key === 'Escape' && open.value) {
    // Ferme la liste sans fermer la fenêtre qui la contient.
    event.stopPropagation();
    open.value = false;
  }
}
</script>

<template>
  <div class="space-y-2">
    <div
      v-if="recentChoices.length > 0 && !disabled"
      class="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Derniers enseignants choisis"
    >
      <span class="text-xs text-ink-muted">Récents :</span>
      <button
        v-for="option in recentChoices"
        :key="option.id"
        type="button"
        class="inline-flex h-[30px] items-center rounded-full border border-slate-200 bg-white px-3 text-[13px] font-medium text-ink hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
        :title="`Ajouter ${option.name}`"
        @click="pick(option)"
      >
        + {{ option.name }}
      </button>
    </div>

    <input
      :id="inputId"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-label="Ajouter un professeur"
      aria-autocomplete="list"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-activedescendant="open && results.length > 0 ? optionId(activeIndex) : undefined"
      :value="query"
      :disabled="disabled || loading"
      :placeholder="
        disabled
          ? 'Cours en autonomie (aucun professeur)'
          : loading
            ? 'Chargement...'
            : 'Rechercher un professeur (nom ou initiales)'
      "
      class="w-full rounded-ctl border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
      @input="onInput"
      @focus="open = true"
      @click="open = true"
      @blur="open = false"
      @keydown="onKeydown"
    />
    <div v-if="open && !disabled" class="rounded-ctl border border-slate-300 bg-white shadow-sm">
      <ul v-if="results.length > 0" :id="listId" role="listbox" class="max-h-48 overflow-y-auto">
        <!-- mousedown et non click : le champ perdrait le focus (et la liste se fermerait) avant le clic -->
        <li
          v-for="(option, index) in results"
          :id="optionId(index)"
          :key="option.id"
          role="option"
          :aria-selected="index === activeIndex"
          class="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm"
          :class="{ 'bg-slate-100': index === activeIndex }"
          @mousedown.prevent="pick(option)"
          @mousemove="activeIndex = index"
        >
          <span>{{ option.name }}</span>
          <span v-if="option.code" class="text-xs font-semibold text-ink-muted">{{
            option.code
          }}</span>
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-ink-muted">Aucun professeur ne correspond.</p>
    </div>
  </div>
</template>
