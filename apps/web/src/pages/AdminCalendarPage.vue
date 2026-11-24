<script setup lang="ts">
import { computed } from 'vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import CalendarTable from '@/features/calendar/CalendarTable.vue';
import { useAuthStore } from '@/stores/authStore';

const auth = useAuthStore();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);
</script>

<template>
  <AdminLayout>
    <div class="h-full w-full min-h-0 overflow-x-auto">
      <CalendarTable :readonly="isReaderOrExtended" />
    </div>
  </AdminLayout>
</template>
