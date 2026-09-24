<script setup lang="ts">
import { computed } from "vue";
import { CalendarContent, CalendarGroup, CalendarWeek, SlotType } from "@/types/models/calendars";
import { useCalendarStore } from "@/stores/calendar";
import { Pencil } from "lucide-vue-next";

const calendarStore = useCalendarStore();

const props = defineProps<{
    content: CalendarContent;
    contentType: SlotType | null;
    groupData: CalendarGroup;
    weekData: CalendarWeek;
    readonly?: boolean;
}>();

const openEditPopup = () => {
    if (props.readonly) {
        return;
    }
    calendarStore.showEditCalendarPopup({
        slot: props.content,
        groupData: props.groupData,
        weekData: props.weekData,
    });
};

const teacherCodeDisplay = computed(() => {
    if (!props.content.teacherCodes || props.content.teacherCodes.length === 0) {
        return "—";
    }

    return props.content.teacherCodes.join(" / ");
});
</script>

<template>
    <div
        :class="[
            'relative h-full px-2 flex items-center justify-center border-r-2 border-r-gray-200 cursor-pointer transition-colors duration-150 group',
            {
                'bg-yellow-200 hover:bg-yellow-300': contentType === SlotType.CM,
                'bg-red-200 hover:bg-red-300': contentType === SlotType.TD,
                'bg-blue-200 hover:bg-blue-300': contentType === SlotType.TP,
                neutralized: content.isNeutralized,
            },
        ]"
        :style="{ width: `${content.hours * 96}px` }"
        @dblclick.stop="openEditPopup"
    >
        <p
            class="text-gray-600 text-ellipsis overflow-hidden text-nowrap text-sm font-semibold"
        >
            {{ teacherCodeDisplay }} - {{ content.hours }}h
        </p>

        <button
            v-if="!readonly"
            @click.stop="openEditPopup"
            class="absolute top-1 right-1 p-1 bg-white/50 hover:bg-white/80 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
            title="Modifier le créneau"
        >
            <Pencil :size="12" class="text-gray-700" />
        </button>
    </div>
</template>

<style scoped>
.neutralized {
    filter: brightness(0.8);
    background-image: repeating-linear-gradient(
        45deg,
        transparent,
        transparent 10px,
        rgba(255, 150, 150, 1) 10px,
        rgba(255, 150, 150, 1) 12px
    );
}
</style>
