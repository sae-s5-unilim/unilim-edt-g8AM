<script setup lang="ts">
import Popup from '@/ui/popup/PopupComponent.vue';
import Button from '@/ui/FormButton.vue';

defineProps<{ show?: boolean }>();

defineEmits(['cancel', 'confirm']);
</script>

<template>
  <Popup
    title="Annuler la génération ?"
    :show="show"
    custom-class="max-w-md"
    @close="$emit('cancel')"
  >
    <div class="flex flex-col gap-4 text-sm">
      <p>
        Le calcul s'arrête et l'emploi du temps de <strong>toutes les promotions</strong> de ce
        lancement revient à ce qu'il était avant « Générer », y compris celles déjà terminées.
      </p>
      <p class="text-amber-800">
        Une modification faite à la main sur ces cours pendant la génération serait aussi effacée.
      </p>
      <div class="flex flex-wrap justify-end gap-2">
        <Button @click="$emit('cancel')">Continuer à générer</Button>
        <Button class="btn-danger" @click="$emit('confirm')"> Annuler la génération </Button>
      </div>
    </div>
  </Popup>
</template>
