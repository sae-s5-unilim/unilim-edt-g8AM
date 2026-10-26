<script setup lang="ts">
import Popup from '@/ui/popup/PopupComponent.vue';
import Button from '@/ui/FormButton.vue';

defineProps<{
  show?: boolean;
}>();

defineEmits(['cancel', 'delete']);
</script>

<template>
  <!--
      Pas d'enveloppe `fixed inset-0` ici : PopupComponent se positionne déjà lui-même et ne
      s'affiche que si `show` est vrai. Une enveloppe permanente couvrirait tout l'écran même
      popup fermée et intercepterait les clics des boutons en dessous.
    -->
  <Popup
    title="Confirmation de suppression"
    :show="show"
    custom-class="max-w-sm"
    @close="$emit('cancel')"
  >
    <div class="flex flex-col gap-4">
      <p>Êtes-vous sûr de vouloir supprimer cet élément ?</p>
      <div class="flex flex-wrap justify-end gap-2">
        <Button @click="$emit('cancel')">Annuler</Button>
        <Button class="btn-danger" @click="$emit('delete')">Supprimer</Button>
      </div>
    </div>
  </Popup>
</template>
