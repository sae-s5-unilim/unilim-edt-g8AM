<script setup lang="ts">
import Popup from "@/Components/Popup/PopupComponent.vue";
import Button from "@/Components/FormButton.vue";
defineProps<{
    show?: boolean;
}>();

const emit = defineEmits(['cancel', 'delete']);
</script>

<template>
  <div class="fixed inset-0" style="z-index: 1100">
    <Popup 
      title="Confirmation de suppression" 
      :show="show"
      custom-class="max-w-sm"
      @close="$emit('cancel')"
    >
      <div class="flex flex-col gap-4">
        <p>Êtes-vous sûr de vouloir supprimer cet élément ?</p>
        
        <div class="flex justify-end gap-4">
          <Button 
            class="bg-gray-500 text-white" 
            @click="$emit('cancel')"
          >
            Annuler
          </Button>
          <Button 
            class="bg-red-500 text-white" 
            @click="$emit('delete')"
          >
            Supprimer
          </Button>
        </div>
      </div>
    </Popup>
  </div>
</template>
