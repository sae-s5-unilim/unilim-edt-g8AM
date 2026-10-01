<script setup lang="ts">
import ListManager from '@/ui/list/ListManager.vue';
import { Teacher } from '@/types/models/teachers';

defineProps<{
  title?: string;
  teachers: Teacher[];
}>();

const emit = defineEmits(['add', 'update', 'delete']);

const handleEdit = (teacher: Teacher) => {
  emit('update', teacher);
};

const handleAdd = (newTeacher: Partial<Teacher>) => {
  emit('add', newTeacher);
};
</script>

<template>
  <div class="teachers-list-manager h-full w-full">
    <ListManager
      title="Enseignants"
      :items="teachers"
      @add="handleAdd"
      @edit="handleEdit"
    />
  </div>
</template>
