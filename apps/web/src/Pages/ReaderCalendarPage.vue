<script setup lang="ts">
import MainLayout from '@/Layouts/MainLayout.vue';
import CalendarTable from '@/Calendar/CalendarTable.vue';

defineProps<{
    message?: string;
    role?: string;
}>();
</script>

<template>
    <MainLayout>
        <div v-if="message" class="welcome-message">
            {{ message }}
        </div>
        <div class="h-full bg-white rounded-lg shadow-sm p-6">
            <CalendarTable :readonly="true" />
        </div>
    </MainLayout>
</template>

<style scoped>
.welcome-message {
    background-color: #f3f4f6;
    padding: 1rem;
    margin: 1rem;
    border-radius: 0.5rem;
    text-align: center;
    font-size: 1.1rem;
    color: #374151;
}
</style>
