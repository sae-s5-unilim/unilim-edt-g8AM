<script setup lang="ts">
const props = defineProps<{ type?: 'button' | 'submit' | 'reset' }>();
const emit = defineEmits<{ (e: 'click', event: MouseEvent): void }>();

const handleClick = (event: MouseEvent) => {
  emit('click', event);
};
</script>

<template>
  <!-- Forme commune de la maquette (.btn, #403). La couleur passée par la page (bg-…) l'emporte. -->
  <button class="btn" :type="props.type ?? 'button'" @click="handleClick">
    <slot />
  </button>
</template>
