<script setup lang="ts">
import { computed, defineProps } from "vue";

const props = defineProps<{
    groupData: any;
}>();

const groupHoursSum = computed(() => {
    if (!props.groupData?.contents || props.groupData.contents.length === 0) {
        return '0.0';
    }

    const sum = props.groupData.contents.reduce((total: number, content: any) => {
        const hoursValue = Number(content?.hours ?? 0);
        return Number.isFinite(hoursValue) ? total + hoursValue : total;
    }, 0);

    return Number(sum).toFixed(1);
});
</script>

<template>
    <div class="flex w-max h-full">
        <div
            class="w-12 flex items-center justify-start bg-white border-r-2 border-b-2 border-gray-200"
        >
            <p class="w-full text-center">{{ groupHoursSum }}</p>
        </div>
        <div class="flex flex-col h-full">
            <RightSidebarElement
                v-for="group in groupData.groups"
                :key="group.id"
                :group-data="group"
                class="h-full"
            />
        </div>
    </div>
</template>
