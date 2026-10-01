<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import HeaderMenu from "@/Components/Navigation/HeaderMenu.vue";
import { sidebarMenuItems } from "@/config/navigation";
import MainLayout from "./MainLayout.vue";
import AddYearPopup from "@/Components/Popup/AddYearPopup.vue";
import IconButton from "@/Components/IconButton.vue";
import Filter from "@/Components/Filter.vue";
import { api } from "@/api/client";
import { useYearsStore } from "@/stores/yearsStore";
import { useAuthStore } from "@/stores/authStore";

const auth = useAuthStore();
const yearsStore = useYearsStore();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

const currentPath = ref(window.location.pathname.split("/")[1]);
const showAddYearPopup = ref(false);

const selectedYear = computed(() => yearsStore.selectedYear);

const handlePreviousYear = () => {
    yearsStore.selectPrevious();
};

const handleNextYear = () => {
    yearsStore.selectNext();
};

const getCurrentSubmenu = () => {
    const currentItem = sidebarMenuItems.find(
        (item) => item.route === currentPath.value
    );
    return currentItem?.submenu;
};

const handleAddYear = () => {
    showAddYearPopup.value = true;
};

const handleYearAdded = () => {
    showAddYearPopup.value = false;
    void yearsStore.fetchYears(true);
};

onMounted(() => {
    void yearsStore.fetchYears();
});
</script>

<template>
    <MainLayout>
        <div class="flex flex-col gap-10 h-full">
            <div class="flex justify-between items-center px-6 pt-0">
                <HeaderMenu v-if="!isReaderOrExtended && getCurrentSubmenu()" :items="getCurrentSubmenu()!" />
                <div v-else />
                <div class="flex items-center gap-4">
                    <Filter
                        :selectedItemName="selectedYear"
                        :hasBorder="true"
                        @previous="handlePreviousYear"
                        @next="handleNextYear"
                    />
                    <IconButton
                        v-if="!isReaderOrExtended"
                        @click="handleAddYear"
                        icon-class="Plus"
                        bg-color="#FFD8E4"
                        icon-color="black"
                        :small="false"
                        :style="{
                            borderRadius: '8px',
                            height: '42px',
                            width: '42px',
                            padding: '0',
                        }"
                    />
                </div>
            </div>
            <div class="content w-full flex-1">
                <slot />
            </div>
        </div>
    </MainLayout>

    <AddYearPopup
        v-if="showAddYearPopup"
        :show="showAddYearPopup"
        @close="showAddYearPopup = false"
        @add="handleYearAdded"
    />
</template>
