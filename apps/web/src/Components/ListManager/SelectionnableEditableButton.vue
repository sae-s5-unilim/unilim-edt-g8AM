<script setup lang="ts">
import SelectionnableButton from "./SelectionnableButton.vue";
import IconButton from "@/Components/IconButton.vue";
import { Item } from "@/types/models/utils";
import { getCurrentInstance } from "vue";

const props = defineProps<{
    item: Item;
    selected?: boolean;
}>();

const currentInstance = getCurrentInstance();

const emit = defineEmits(["select", "edit", "delete"]);

const hasListener = (eventName: string) => {
  const instance = getCurrentInstance()
  return !!instance!.vnode.props?.[`on${eventName[0].toUpperCase()}${eventName.slice(1)}`]
}

const handleEdit = () => {
    emit("edit", props.item.id);
};

const handleSelect = () => {
    emit("select", props.item.id);
};

const handleDelete = () => {
    emit("delete", props.item.id);
};

const handleDrag = (event: DragEvent) => {
    if (event.dataTransfer) {
        // Format attendu par CalendarCell
        const teacherData = {
            id: props.item.id,
            name: props.item.name
        };
        event.dataTransfer.setData('teacher', JSON.stringify(teacherData));
        event.dataTransfer.effectAllowed = 'move';
    }
};
</script>

<template>
    <div class="selectionnable-button-editable flex items-center gap-2">
        <SelectionnableButton
            class="w-full"
            :name="item.name"
            :selected
            @click="handleSelect"
            @dragstart="handleDrag"
        />
        <IconButton
            v-if="hasListener('delete')"
            iconClass="Trash"
            bgColor="#FDE8E8"
            iconColor="#DC2626"
            @click="handleDelete"
            hasShadow
        />

        <IconButton
            v-if="hasListener('edit')"
            iconClass="Pencil"
            bgColor="#E8DEF8"
            @click="handleEdit"
            hasShadow
        />
    </div>
</template>
