<script setup lang="ts">
import type { User } from '@/types/models/teachers';

const props = defineProps<{
  modelValue: Partial<User>;
}>();

const emit = defineEmits(['update:modelValue']);

const updateField = (key: keyof User, value: string) => {
  emit('update:modelValue', { 
    ...props.modelValue, 
    [key]: value 
  });
};
</script>

<template>
  <div class="flex flex-col gap-6">
    <!-- Prénom -->
    <div class="flex flex-col gap-2">
      <label class="text-lg font-medium">Prénom</label>
      <input 
        :value="modelValue.firstname"
        @input="updateField('firstname', ($event.target as HTMLInputElement).value)"
        type="text" 
        class="border border-gray-300 rounded-lg p-2"
        placeholder="ex : Jean"
      />
    </div>

    <!-- Nom -->
    <div class="flex flex-col gap-2">
      <label class="text-lg font-medium">Nom</label>
      <input 
        :value="modelValue.lastname"
        @input="updateField('lastname', ($event.target as HTMLInputElement).value)"
        type="text" 
        class="border border-gray-300 rounded-lg p-2"
        placeholder="ex : Dupont"
      />
    </div>

    <slot name="actions" />
  </div>
</template>