<script setup lang="ts">
import Popup from "@/ui/popup/PopupComponent.vue";

defineProps<{
    show?: boolean;
}>();

const emit = defineEmits(["close", "cancel", "confirm"]);
</script>

<template>
  <Popup 
    title="Modifications non enregistrées"
    :show="show"
    @close="emit('cancel')"
  >
    <div class="flex flex-col gap-4">
      <p>Voulez-vous vraiment fermer sans sauvegarder ?</p>
      
      <div class="flex justify-end gap-4">
        <button
          type="button"
          class="px-4 py-2 rounded-lg bg-gray-300 hover:bg-gray-400 transition-colors"
          @click.prevent="emit('cancel')"
        >
          Annuler
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white transition-colors"
          @click.prevent="emit('close')"
        >
          Fermer sans sauvegarder
        </button>
      </div>
    </div>
  </Popup>
</template>
