<script setup lang="ts">
import AvailabilityEditor from '@/features/availabilities/AvailabilityEditor.vue';
import type { AvailabilityEditorTexts } from '@/types/models/availabilities';
import type { RoomAvailabilityInput } from '@/types/models/rooms';
import type { SelectOption } from '@/types/models/utils';

defineProps<{
  availabilities: RoomAvailabilityInput[];
  weeks: SelectOption[];
}>();

const emit = defineEmits<{
  'update:availabilities': [availabilities: RoomAvailabilityInput[]];
  edited: [];
}>();

// Une salle n'a que des indisponibilités.
const texts: AvailabilityEditorTexts = {
  title: 'Indisponibilités',
  empty: 'Aucune indisponibilité définie. Cliquez sur "Ajouter" pour en créer une.',
  newTitle: 'Ajouter une indisponibilité',
  editTitle: "Modifier l'indisponibilité",
  frequencyLabel: 'Type :',
  recurringHint: "Cette indisponibilité s'appliquera à toutes les semaines",
  exceptionalHint: "Cette indisponibilité s'appliquera uniquement à la semaine sélectionnée",
};
</script>

<template>
  <AvailabilityEditor
    :availabilities="availabilities"
    :weeks="weeks"
    :texts="texts"
    @update:availabilities="emit('update:availabilities', $event)"
    @edited="emit('edited')"
  />
</template>
