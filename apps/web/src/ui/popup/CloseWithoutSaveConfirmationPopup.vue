<script setup lang="ts">
import Popup from '@/ui/popup/PopupComponent.vue';

defineProps<{
  show?: boolean;
}>();

const emit = defineEmits(['close', 'cancel']);
</script>

<template>
  <Popup title="Modifications non enregistrées" :show="show" @close="emit('cancel')">
    <div class="flex flex-col gap-4">
      <p>Voulez-vous vraiment fermer sans sauvegarder ?</p>

      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" class="btn" @click.prevent="emit('cancel')">Annuler</button>
        <button type="button" class="btn btn-danger" @click.prevent="emit('close')">
          Fermer sans sauvegarder
        </button>
      </div>
    </div>
  </Popup>
</template>
