<script setup lang="ts">
import Popup from "@/Components/Popup/PopupComponent.vue";

const emit = defineEmits(["delete", "cancel"]);

const props = defineProps<{
    show?: boolean;
}>();

const handleDeleteClick = () => {
    console.log("Delete button clicked in confirmation popup");
    emit("delete");
};

const handleCancelClick = () => {
    console.log("Cancel button clicked in confirmation popup");
    emit("cancel");
};

console.log("helo wold");
</script>

<template>
    <Popup title="Suppression" :show="props.show" @close="handleCancelClick">
        <div class="flex flex-col gap-4">
            <p>Êtes-vous sûr de vouloir supprimer cet élément ?</p>
            <div class="flex gap-4 justify-end">
                <button
                    type="button"
                    class="px-4 py-2 rounded-lg bg-gray-300 hover:bg-gray-400 transition-colors"
                    @click.prevent="handleCancelClick"
                >
                    Annuler
                </button>
                <button
                    type="button"
                    class="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-medium transition-colors"
                    @click.prevent="handleDeleteClick"
                >
                    Supprimer
                </button>
            </div>
        </div>
    </Popup>
</template>
