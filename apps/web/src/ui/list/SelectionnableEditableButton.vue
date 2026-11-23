<script setup lang="ts">
import SelectionnableButton from '@/ui/list/SelectionnableButton.vue';
import IconButton from '@/ui/IconButton.vue';
import { themeColors } from '@/css/theme';
import { Item } from '@/types/models/utils';
import { getCurrentInstance } from 'vue';

const props = defineProps<{
  item: Item;
  selected?: boolean;
}>();

const emit = defineEmits(['select', 'edit', 'delete']);

const hasListener = (eventName: string) => {
  const instance = getCurrentInstance();
  return !!instance!.vnode.props?.[`on${eventName[0].toUpperCase()}${eventName.slice(1)}`];
};

const handleEdit = () => {
  emit('edit', props.item.id);
};

const handleSelect = () => {
  emit('select', props.item.id);
};

const handleDelete = () => {
  emit('delete', props.item.id);
};

const handleDrag = (event: DragEvent) => {
  if (event.dataTransfer) {
    // Format attendu par CalendarCell
    const teacherData = {
      id: props.item.id,
      name: props.item.name,
    };
    event.dataTransfer.setData('teacher', JSON.stringify(teacherData));
    event.dataTransfer.effectAllowed = 'move';
  }
};
</script>

<template>
  <div class="selectionnable-button-editable flex items-center gap-2">
    <SelectionnableButton
      class="w-full"
      :name="item.name"
      :detail="item.detail"
      :selected
      @click="handleSelect"
      @dragstart="handleDrag"
    />
    <IconButton
      v-if="hasListener('delete')"
      icon-class="Trash"
      bg-color="#FDE8E8"
      :icon-color="themeColors.danger.DEFAULT"
      aria-label="Supprimer"
      title="Supprimer"
      small
      padding="p-2.5"
      :icon-size="18"
      @click="handleDelete"
    />

    <IconButton
      v-if="hasListener('edit')"
      icon-class="Pencil"
      :bg-color="themeColors.edit.DEFAULT"
      aria-label="Modifier"
      title="Modifier"
      small
      padding="p-2.5"
      :icon-size="18"
      @click="handleEdit"
    />
  </div>
</template>
