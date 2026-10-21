<script setup lang="ts">
import Popup from '@/ui/popup/PopupComponent.vue';
import Button from '@/ui/FormButton.vue';

defineProps<{
  show?: boolean;
  /** Règles enfreintes par le placement, une phrase chacune (renvoyées par l'API). */
  reasons: string[];
}>();

defineEmits(['cancel', 'confirm']);
</script>

<template>
  <!-- Pas d'enveloppe `fixed inset-0` : PopupComponent se positionne lui-même (voir
       DeleteConfirmationPopup). -->
  <Popup
    title="Placement à confirmer"
    :show="show"
    custom-class="max-w-md"
    @close="$emit('cancel')"
  >
    <div class="flex flex-col gap-4">
      <p>Ce placement enfreint les règles suivantes :</p>
      <ul class="list-disc pl-5 text-sm text-amber-800">
        <li v-for="reason in reasons" :key="reason">{{ reason }}</li>
      </ul>
      <p>Voulez-vous placer le cours quand même ?</p>
      <div class="flex justify-end gap-4">
        <Button class="bg-gray-500 text-white" @click="$emit('cancel')">Annuler</Button>
        <Button class="bg-amber-500 text-white" @click="$emit('confirm')">
          Placer quand même
        </Button>
      </div>
    </div>
  </Popup>
</template>
