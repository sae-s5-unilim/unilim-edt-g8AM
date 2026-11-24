<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue';
import type { Teaching } from '@/types/models/teachings';
import { filterTeachings } from './filterTeachings';

/**
 * Choix d'une ressource par recherche (code ou titre) au lieu d'un menu qui les liste toutes.
 * La liste de résultats s'affiche sous le champ, dans le flux de la page : le popup parent ne
 * la rogne pas.
 */
const props = defineProps<{
  teachings: Teaching[];
  /** Identifiant de la ressource choisie, « '' » tant qu'aucune ne l'est. */
  modelValue: number | '';
  loading?: boolean;
  /** Identifiant du champ de recherche, pour qu'un libellé `for` le désigne. */
  inputId?: string;
}>();

const emit = defineEmits<{
  (event: 'update:modelValue', value: number | ''): void;
}>();

const listId = useId();
const query = ref('');
/** Texte écrit dans le champ au moment du choix : sert à savoir si l'on en est resté là. */
const selectedLabel = ref('');
const open = ref(false);
const activeIndex = ref(0);

// Juste après un choix, le champ contient le titre entier : on remontre alors toute la liste
// plutôt que l'unique ressource choisie.
const results = computed(() =>
  query.value === selectedLabel.value
    ? props.teachings
    : filterTeachings(props.teachings, query.value),
);

const optionId = (index: number) => `${listId}-${index}`;

function select(teaching: Teaching) {
  query.value = teaching.name;
  selectedLabel.value = teaching.name;
  open.value = false;
  emit('update:modelValue', teaching.id);
}

function onInput(event: Event) {
  query.value = (event.target as HTMLInputElement).value;
  open.value = true;
  activeIndex.value = 0;
  // Le texte ne désigne plus la ressource choisie : il faut en choisir une dans la liste.
  if (props.modelValue !== '') emit('update:modelValue', '');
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
    // Dans un formulaire, Entrée enverrait le formulaire : ici elle choisit la ressource.
    event.preventDefault();
    const teaching = results.value[activeIndex.value];
    if (teaching) select(teaching);
  } else if (event.key === 'Escape' && open.value) {
    // Ferme la liste sans fermer le popup qui la contient.
    event.stopPropagation();
    open.value = false;
  }
}

// Le formulaire parent remet le choix à zéro à chaque ouverture : le champ doit suivre.
watch(
  () => props.modelValue,
  (value) => {
    if (value !== '') {
      const teaching = props.teachings.find((item) => item.id === value);
      if (teaching) {
        query.value = teaching.name;
        selectedLabel.value = teaching.name;
      }
    } else if (selectedLabel.value !== '' && query.value === selectedLabel.value) {
      query.value = '';
      selectedLabel.value = '';
    }
  },
  { immediate: true },
);
</script>

<template>
  <div>
    <input
      :id="inputId"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-label="Ressource"
      aria-autocomplete="list"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-activedescendant="open && results.length > 0 ? optionId(activeIndex) : undefined"
      :value="query"
      :disabled="loading"
      :placeholder="loading ? 'Chargement...' : 'Rechercher une ressource (code ou titre)'"
      class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
      @input="onInput"
      @focus="open = true"
      @click="open = true"
      @blur="open = false"
      @keydown="onKeydown"
    />
    <div v-if="open" class="mt-1 border border-gray-300 rounded-md bg-white shadow-sm">
      <ul v-if="results.length > 0" :id="listId" role="listbox" class="max-h-56 overflow-y-auto">
        <!-- mousedown et non click : le champ perdrait le focus (et la liste se fermerait) avant le clic -->
        <li
          v-for="(teaching, index) in results"
          :id="optionId(index)"
          :key="teaching.id"
          role="option"
          :aria-selected="teaching.id === modelValue"
          class="px-3 py-2 text-sm cursor-pointer"
          :class="{
            'bg-gray-100': index === activeIndex,
            'font-semibold': teaching.id === modelValue,
          }"
          @mousedown.prevent="select(teaching)"
          @mousemove="activeIndex = index"
        >
          {{ teaching.name }}
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-gray-500">Aucune ressource ne correspond.</p>
    </div>
  </div>
</template>
