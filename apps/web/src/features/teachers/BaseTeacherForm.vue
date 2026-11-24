<script setup lang="ts">
import { useId } from 'vue';
import type { User } from '@/types/models/teachers';

const props = defineProps<{
  modelValue: Partial<User>;
}>();

const emit = defineEmits(['update:modelValue', 'submit']);

const formId = useId();

const updateField = (key: keyof User, value: string) => {
  emit('update:modelValue', {
    ...props.modelValue,
    [key]: value,
  });
};
</script>

<template>
  <form class="flex flex-col gap-6" @submit.prevent="emit('submit')">
    <!-- Prénom -->
    <div class="flex flex-col gap-2">
      <label :for="`${formId}-firstname`" class="text-lg font-medium">Prénom</label>
      <input
        :id="`${formId}-firstname`"
        :value="modelValue.firstname"
        name="firstname"
        type="text"
        class="border border-gray-300 rounded-lg p-2"
        placeholder="ex : Jean"
        @input="updateField('firstname', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- Nom -->
    <div class="flex flex-col gap-2">
      <label :for="`${formId}-lastname`" class="text-lg font-medium">Nom</label>
      <input
        :id="`${formId}-lastname`"
        :value="modelValue.lastname"
        name="lastname"
        type="text"
        class="border border-gray-300 rounded-lg p-2"
        placeholder="ex : Dupont"
        @input="updateField('lastname', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <slot name="actions" />
  </form>
</template>
