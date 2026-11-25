<script setup lang="ts">
import AvailabilityEditor from '@/features/availabilities/AvailabilityEditor.vue';
import type { AvailabilityEditorTexts } from '@/types/models/availabilities';
import type { TeacherAvailabilityInput } from '@/types/models/teachers';
import type { SelectOption } from '@/types/models/utils';

defineProps<{
  availabilities: TeacherAvailabilityInput[];
  weeks: SelectOption[];
}>();

const emit = defineEmits<{
  'update:availabilities': [availabilities: TeacherAvailabilityInput[]];
  edited: [];
}>();

// Un enseignant a trois sortes de règles : indisponible, disponible uniquement, souhaité.
const texts: AvailabilityEditorTexts = {
  title: 'Disponibilités & Indisponibilités',
  description:
    "Renseignez les plages où l'enseignant est indisponible, disponible uniquement ou celles qu'il préfère.",
  empty: 'Aucune règle définie. Cliquez sur "+ Ajouter" pour en créer une.',
  newTitle: 'Ajouter une plage horaire',
  editTitle: 'Modifier la plage horaire',
  frequencyLabel: 'Fréquence :',
  recurringHint: '',
  exceptionalHint: "Cette règle s'appliquera uniquement à la semaine sélectionnée",
};
</script>

<template>
  <AvailabilityEditor
    :availabilities="availabilities"
    :weeks="weeks"
    :texts="texts"
    with-kinds
    @update:availabilities="emit('update:availabilities', $event)"
    @edited="emit('edited')"
  />
</template>
