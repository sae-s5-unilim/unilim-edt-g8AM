<script setup lang="ts">
import { getCurrentInstance } from "vue";
import SelectionnableEditableButton from "@/ui/list/SelectionnableEditableButton.vue";
import { Item } from "@/types/models/utils";

const emit = defineEmits(["select", "edit", "delete"]);

const hasListener = (eventName: string) => {
  const instance = getCurrentInstance()
  return !!instance!.vnode.props?.[`on${eventName[0].toUpperCase()}${eventName.slice(1)}`]
}

const handleSelect = hasListener("select") ? (itemId: number) => {
    emit("select", itemId);
} : undefined;

const handleEdit = hasListener("edit") ? (itemId: number) => {
    emit("edit", itemId);
} : undefined;

const handleDelete = hasListener("delete") ? (itemId: number) => {
    emit("delete", itemId);
} : undefined;

defineProps<{
    items: Item[];
    selectedItemsId?: number[];
}>();
</script>

<template>
    <div class="flex flex-col gap-3">
        <SelectionnableEditableButton
            v-for="item in items"
            :key="item.id"
            :item="item"
            :selected="selectedItemsId?.includes(item.id)"
            @select="handleSelect"
            @edit="handleEdit"
            @delete="handleDelete"
        />
    </div>
</template>
