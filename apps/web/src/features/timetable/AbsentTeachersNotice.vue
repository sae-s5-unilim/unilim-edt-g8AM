<script setup lang="ts">
import { type AbsentTeacherEntry, WEEKDAY_LABELS } from '@unilim-edt/shared';

defineProps<{ entries: AbsentTeacherEntry[] }>();
</script>

<template>
  <div role="status" class="border-b border-amber-100 bg-amber-50 px-6 py-3 text-sm text-amber-900">
    <p class="font-semibold">
      {{
        entries.length === 1
          ? '1 cours est placé alors que son enseignant est indisponible.'
          : `${entries.length} cours sont placés alors que leur enseignant est indisponible.`
      }}
    </p>
    <ul class="mt-1 max-h-32 list-disc overflow-y-auto pl-5">
      <li v-for="entry in entries" :key="entry.id">
        {{ WEEKDAY_LABELS[entry.weekday] }} {{ entry.startTime }} : {{ entry.courseType }}
        {{ entry.title }} ({{ entry.audience }}), {{ entry.teachers.join(', ') }}
      </li>
    </ul>
  </div>
</template>
