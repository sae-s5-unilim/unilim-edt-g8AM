<script setup lang="ts">
import Icon from '@/ui/Icon.vue';
import IconButton from '@/ui/IconButton.vue';
import { themeColors } from '@/css/theme';

/**
 * @component SearchBar
 * @description Barre de recherche réutilisable avec une icône de recherche et des options pour ajouter des boutons d'import et d'ajout
 *
 * @example
 * ```vue
 * <SearchBar
 *   placeholder="Rechercher un élément..."
 *   hasImport
 *   hasAdd
 *   @importClick="handleImport"
 *   @addClick="handleAdd"
 * />
 * ```
 *
 * @example Version compacte
 * ```vue
 * <SearchBar
 *   placeholder="Rechercher..."
 *   small
 * />
 * ```
 */

defineProps<{
  /** Placeholder de la barre de recherche*/
  placeholder: string;
  /** Indique si la barre de recherche doit avoir un bouton d'import */
  hasImport?: boolean;
  /** Indique si la barre de recherche doit avoir un bouton d'ajout */
  hasAdd?: boolean;
  canAdd?: boolean;
  /** Indique si la barre de recherche doit être en version compacte */
  small?: boolean;
}>();

const emit = defineEmits(['importClick', 'addClick', 'input']);
</script>

<template>
  <div
    v-if="!small"
    class="search-bar flex items-center gap-2 border border-slate-300 rounded-ctl p-1 pl-3 bg-white focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/30"
  >
    <Icon name="Search" :stroke-width="2" color="#64748b" :size="20" />
    <input
      class="border-none focus:ring-0 w-full bg-transparent text-sm"
      type="text"
      :aria-label="placeholder"
      :placeholder="placeholder"
      @input="emit('input', $event)"
    />
    <IconButton
      v-if="hasImport"
      icon-class="Import"
      :bg-color="themeColors.edit.DEFAULT"
      aria-label="Importer"
      title="Importer"
      small
      :icon-size="16"
      @click="emit('importClick')"
    />
    <IconButton
      v-if="hasAdd"
      :disabled="!canAdd"
      icon-class="Plus"
      :bg-color="themeColors.brand.DEFAULT"
      aria-label="Ajouter"
      title="Ajouter"
      small
      :icon-size="16"
      @click="emit('addClick')"
    />
  </div>
  <div
    v-else
    class="search-bar small flex items-center gap-1 border border-slate-300 rounded-ctl p-1 pl-2 bg-white focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/30"
  >
    <Icon name="Search" :stroke-width="2" color="#64748b" :size="20" />
    <input
      class="border-none focus:ring-0 w-full bg-transparent py-0 text-sm"
      type="text"
      :aria-label="placeholder"
      :placeholder="placeholder"
      @input="emit('input', $event)"
    />
  </div>
</template>
