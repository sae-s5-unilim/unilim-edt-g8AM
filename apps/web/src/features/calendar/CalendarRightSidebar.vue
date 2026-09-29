<script setup lang="ts">
import RightSidebarElement from "@/features/calendar/RightSidebarElement.vue";

defineProps<{
    weeksData: any;
}>();
</script>

<template>
    <div class="flex flex-col border-gray-200 ">
        <div v-for="week in weeksData" :key="week.id" class="min-h-52 flex flex-col">
            <RightSidebarElement
                v-for="group in week.groups"
                :key="group.id"
                :group-data="group"
                class="h-full border-l-2"
            />
        </div>
    </div>
</template>
