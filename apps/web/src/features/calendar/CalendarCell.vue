<script setup lang="ts">
import CalendarSlot from "@/features/calendar/CalendarSlot.vue";
import { computed, ref } from "vue";
import { CalendarGroup, CalendarWeek, SlotType } from "@/types/models/calendars";
import { useCalendarStore } from "@/stores/calendar";

const calendarStore = useCalendarStore();

const props = defineProps<{
    groupData: CalendarGroup;
    weekData: CalendarWeek;
    biggestCM: number;
    biggestTD: number;
    biggestTP: number;
    readonly?: boolean;
}>();

const isDragOver = ref<boolean>(false);

const isReadOnly = computed(() => props.readonly ?? false);

const getGroupType = (): SlotType | null => {
    if (props.groupData.type) {
        return props.groupData.type;
    }

    if (props.groupData.contents && props.groupData.contents.length > 0) {
        return props.groupData.contents[0].type as SlotType;
    }

    return null;
};

const handleDragOver = (event: DragEvent) => {
    if (isReadOnly.value) {
        return;
    }
    event.preventDefault();
    isDragOver.value = true;
};

const handleDragLeave = () => {
    if (isReadOnly.value) {
        return;
    }
    isDragOver.value = false;
};

const handleDrop = (e: DragEvent) => {
    if (isReadOnly.value) {
        return;
    }
    const teacherData = JSON.parse(e.dataTransfer?.getData('teacher') || '{}');
    
    const dropTarget = e.target as HTMLElement;
    const cellElement = dropTarget.closest('.calendar-cell');
    
    if (!cellElement) {
        return;
    }
    
    const slotType = getGroupType();

    if (teacherData.id && slotType) {
        localStorage.setItem('lastTeacherDrag', JSON.stringify(teacherData));
        

        calendarStore.showAddCalendarPopup({
            groupData: props.groupData,
            teacherIds: [teacherData.id],
            type: slotType,
            weekData: props.weekData,
        });
    }
    
    isDragOver.value = false;
};

const cellWidth = computed(() => {
    const type = getGroupType();
    switch (type) {
        case SlotType.CM:
            return props.biggestCM * 96;
        case SlotType.TD:
            return props.biggestTD * 96;
        case SlotType.TP:
            return props.biggestTP * 96;
        default:
            return 96;
    }
});

const groupLabel = computed(() => {
    const explicitLabel = props.groupData.name ?? props.groupData.label ?? props.groupData.code;
    return explicitLabel ?? null;
});

</script>

<template>
    <div 
        class="calendar-cell flex w-max h-full"
        :data-cell-type="getGroupType()"
    >
        <div v-if="groupLabel" class="calendar-cell__label">
            <span class="calendar-cell__label-text">{{ groupLabel }}</span>
        </div>
        <div class="calendar-cell__body flex">
        <div
            :class="[
                'relative min-w-96 flex items-center justify-start border-r-2 bg-white border-b-2 border-gray-200 after:absolute after:z-10 after:top-0 after:bottom-0 after:right-0 after:left-0 drop-target',
                { 'after:bg-blue-500 after:opacity-20': isDragOver },
            ]"
            :style="{ width: `${cellWidth}px` }"
            :dropzone="isReadOnly ? undefined : 'link'"
            @dragover="handleDragOver"
            @dragleave="handleDragLeave"
            @drop="
                (e) => {
                    handleDrop(e);
                    isDragOver = false;
                }
            "
        >
            <CalendarSlot
                v-for="content in groupData.contents"
                :content="content"
                :contentType="getGroupType()"
                :groupData="groupData"
                :weekData="props.weekData"
                :readonly="isReadOnly"
            />
        </div>
        <div class="flex flex-col">
            <CalendarCell
                v-for="group in groupData.groups"
                :key="group.id"
                :groupData="group"
                :biggestCM="props.biggestCM"
                :biggestTD="props.biggestTD"
                :biggestTP="props.biggestTP"
                :weekData="props.weekData"
                :readonly="isReadOnly"
            />
        </div>
        </div>
    </div>
</template>

<style scoped>
.drop-target::after {
    pointer-events: none;
}

.calendar-cell__label {
    width: 30%;
    min-width: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-right: 1px solid #e2e8f0;
}

.calendar-cell__label-text {
    font-size: 0.75rem;
    font-weight: 600;
    color: #1f2937;
    text-align: right;
    word-break: break-word;
}

.calendar-cell__body {
    gap: 0.5rem;
}
</style>
