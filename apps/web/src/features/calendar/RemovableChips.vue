<script setup lang="ts" generic="Id extends number | string">
import Icon from '@/ui/Icon.vue';

/**
 * Pastilles des enseignants ou des salles choisis pour un cours, chacune avec sa croix « Retirer »
 * (maquette). Sans élément, la phrase `emptyText` les remplace. `disabled` masque les croix.
 */
defineProps<{
  items: { id: Id; name: string }[];
  emptyText: string;
  disabled?: boolean;
}>();

const emit = defineEmits<{ remove: [id: Id] }>();
</script>

<template>
  <ul v-if="items.length" class="flex flex-wrap gap-1.5">
    <li
      v-for="item in items"
      :key="item.id"
      class="inline-flex h-[30px] items-center gap-1 rounded-full border border-slate-200 bg-slate-50 pl-3 pr-1 text-[13px] font-medium text-ink-muted"
    >
      {{ item.name }}
      <button
        v-if="!disabled"
        type="button"
        class="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
        :aria-label="`Retirer ${item.name}`"
        :title="`Retirer ${item.name}`"
        @click="emit('remove', item.id)"
      >
        <Icon name="X" :size="14" color="currentColor" />
      </button>
    </li>
  </ul>
  <p v-else class="text-sm text-ink-muted">{{ emptyText }}</p>
</template>
