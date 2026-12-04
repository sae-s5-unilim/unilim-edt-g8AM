<script setup lang="ts">
import { computed } from 'vue';
import type { GenerationCheck } from '@unilim-edt/shared';
import Popup from '@/ui/popup/PopupComponent.vue';
import Button from '@/ui/FormButton.vue';
import { formatMinutes, missingSlotsByWeek, unbalancedPromotions } from './generationCheck';

const props = defineProps<{
  show?: boolean;
  check: GenerationCheck;
}>();

defineEmits(['cancel', 'confirm']);

/** Les créneaux manquants listés au plus par tranche : au-delà, le total suffit. */
const MAX_LISTED_PER_WEEK = 5;

const weeks = computed(() => missingSlotsByWeek(props.check));
const promotions = computed(() => unbalancedPromotions(props.check));
</script>

<template>
  <Popup
    title="Vérification avant génération"
    :show="show"
    custom-class="max-w-xl"
    @close="$emit('cancel')"
  >
    <div class="flex flex-col gap-4 text-sm">
      <section v-if="weeks.length > 0" class="flex flex-col gap-2">
        <p class="font-semibold">
          {{ check.missingSlots.length }} cours du prévisionnel des semaines précédentes n'ont ni
          cours placé, ni report :
        </p>
        <div v-for="week in weeks" :key="week.weekName">
          <p class="font-medium text-amber-800">{{ week.weekName }} ({{ week.slots.length }})</p>
          <ul class="list-disc pl-5 text-amber-800">
            <li v-for="slot in week.slots.slice(0, MAX_LISTED_PER_WEEK)" :key="slot.slotId">
              {{ slot.teachingTitle }} · {{ slot.courseType }} · {{ slot.audience }} ·
              {{ formatMinutes(slot.durationMinutes) }}
            </li>
            <li v-if="week.slots.length > MAX_LISTED_PER_WEEK" class="list-none italic">
              et {{ week.slots.length - MAX_LISTED_PER_WEEK }} autre(s)
            </li>
          </ul>
        </div>
      </section>

      <section v-if="promotions.length > 0" class="flex flex-col gap-2">
        <p class="font-semibold">
          Sur les semaines précédentes, les groupes n'ont pas tous eu autant d'heures de cours :
        </p>
        <div v-for="promotion in promotions" :key="promotion.promotionId">
          <p class="font-medium">{{ promotion.promotionName }}</p>
          <ul class="list-disc pl-5 text-amber-800">
            <li v-for="group in promotion.groups" :key="`${group.kind}-${group.id}`">
              {{ group.name }} : {{ formatMinutes(group.coveredMinutes) }} placées ou reportées, sur
              {{ formatMinutes(group.expectedMinutes) }} au prévisionnel
            </li>
          </ul>
        </div>
      </section>

      <p>Voulez-vous générer quand même ?</p>
      <div class="flex justify-end gap-4">
        <Button class="bg-gray-500 text-white" @click="$emit('cancel')">Annuler</Button>
        <Button class="confirm-generate" @click="$emit('confirm')"> Générer quand même </Button>
      </div>
    </div>
  </Popup>
</template>

<style scoped>
/* Même couleur que le bouton « Générer l'EDT » de la page */
.confirm-generate {
  background: #ffd8e4;
  color: black;
  border: 1px solid black;
  font-weight: 600;
}

.confirm-generate:hover {
  background: #ffc4d6;
}
</style>
