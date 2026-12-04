<script setup lang="ts">
/** Message qui tient lieu de page : accès refusé, adresse inconnue. */
withDefaults(defineProps<{ title: string; heading?: 'h1' | 'h2' }>(), { heading: 'h1' });
</script>

<template>
  <div class="state-empty">
    <component :is="heading" class="text-lg font-bold text-ink">{{ title }}</component>
    <p><slot /></p>
    <RouterLink to="/" class="btn mt-2">Retour à l’accueil</RouterLink>
  </div>
</template>
