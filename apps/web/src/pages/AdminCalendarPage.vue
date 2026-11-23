<script setup lang="ts">
import { computed } from 'vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import ActiveTeacherSelect from '@/features/calendar/ActiveTeacherSelect.vue';
import CalendarTable from '@/features/calendar/CalendarTable.vue';
import { useAuthStore } from '@/stores/authStore';

const auth = useAuthStore();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);
</script>

<template>
  <AdminLayout>
    <div class="h-full w-full flex flex-col gap-3 min-h-0">
      <!-- Les lecteurs ne modifient rien : pas d'enseignant à placer. -->
      <div v-if="!isReaderOrExtended" class="flex flex-wrap items-end gap-2 flex-shrink-0">
        <ActiveTeacherSelect />
      </div>

      <div class="flex-1 min-h-0 w-full overflow-x-auto">
        <CalendarTable :readonly="isReaderOrExtended" />
      </div>
    </div>
  </AdminLayout>
</template>
