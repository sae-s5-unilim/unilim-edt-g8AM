<script setup lang="ts">
/**
 * Mise en page des écrans de connexion et de mot de passe personnel (maquette, #404) : logo réduit,
 * carte centrée, pied de page. Le formulaire est fourni par la page.
 */
defineProps<{ title: string; subtitle?: string }>();
</script>

<template>
  <main class="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-100 px-4 py-8">
    <img
      src="@/assets/logo.png"
      alt="IUT du Limousin — Université de Limoges"
      class="w-[268px] max-w-[80%]"
    />
    <section class="card flex w-full max-w-[400px] flex-col gap-4 p-7" :aria-label="title">
      <div>
        <h1 class="text-xl font-bold text-ink">{{ title }}</h1>
        <p v-if="subtitle" class="mt-1 text-sm text-ink-muted">{{ subtitle }}</p>
      </div>
      <slot />
    </section>
    <p class="text-xs text-ink-muted">IUT du Limousin · Département Informatique</p>
  </main>
</template>
