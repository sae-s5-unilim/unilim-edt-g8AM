<script setup lang="ts">
import ListManager from '@/Components/ListManager/ListManager.vue';
import { onMounted, computed } from 'vue';
import { Subgroup } from '@/types/models/groups';
import { useLabelsStore } from '@/stores/labelsStore';

const labelsStore = useLabelsStore();

const props = defineProps<{
    subgroups: Subgroup[];
}>();

const title = computed(() => {
    return labelsStore.getLabel('Demi-groupe');
});

onMounted(async () => {
    await labelsStore.fetchLabels();
});

</script>

<template>
    <ListManager
        :title="title"
        hasAdd
        :items="props.subgroups"
    />
</template>
