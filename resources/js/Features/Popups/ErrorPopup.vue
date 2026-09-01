<script setup lang="ts">
import Popup from "@/Components/Popup/PopupComponent.vue";

const emit = defineEmits(["close"]);

defineProps<{
    message: string;
}>();
</script>

<template>
    <Popup title="Erreur" :show="true" @close="emit('close')">
        <p>{{ message }}</p>
    </Popup>
</template>
