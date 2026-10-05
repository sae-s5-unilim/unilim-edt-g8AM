<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import HeaderMenu from "@/Components/Navigation/HeaderMenu.vue";
import { sidebarMenuItems } from "@/config/navigation";
import MainLayout from "./MainLayout.vue";
import AddYearPopup from "@/Components/Popup/AddYearPopup.vue";
import IconButton from "@/Components/IconButton.vue";
import Filter from "@/Components/Filter.vue";
import { api } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";

interface Year {
    id: number;
    name: string;
}

const auth = useAuthStore();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

const currentPath = ref(window.location.pathname.split("/")[1]);
const showAddYearPopup = ref(false);
const years = ref<Year[]>([]);
const selectedYearIndex = ref(0);
const importing = ref(false);

const selectedYear = computed(() => {
    return years.value[selectedYearIndex.value]?.name || "Aucune année";
});

const handlePreviousYear = () => {
    if (selectedYearIndex.value > 0) {
        selectedYearIndex.value--;
    }
};

const handleNextYear = () => {
    if (selectedYearIndex.value < years.value.length - 1) {
        selectedYearIndex.value++;
    }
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

onMounted(async () => {
    try {
        const response = await api.get("/years");
        years.value = response.data;
    } catch (error) {
        console.error("Erreur lors de la récupération des années:", error);
    }
});


const fileInput = ref<HTMLInputElement | null>(null);

// Ouvre la boîte de dialogue de sélection de fichier
function triggerFileInput() {
  if (importing.value) return;
  fileInput.value?.click();
}

//Remplace le prévisionelle de l'année par celui dans le csv sélectionné
async function handleFileUpload(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file) return;

  // Validation extension
  if (!file.name.toLowerCase().endsWith('.csv')) {
    alert('Veuillez sélectionner un fichier au format CSV (.csv).');
    target.value = '';
    return;
  }

  const formData = new FormData();
  formData.append('file', file);

  importing.value = true;

  try {
    const currentYearId = years.value[selectedYearIndex.value]?.id;

    if (!currentYearId) {
      alert('Veuillez d’abord sélectionner une année valide.');
      return;
    }

    const response = await api.post(
      `/years/${currentYearId}/slots/csv`,
      formData,
    );

    // Axios place le retour JSON dans .data
    const result = response.data;
    alert(`Importation réussie : ${result.importedCount} créneaux importés.`);

    // Ici : relance le chargement des créneaux de la page si une fonction existe
    // await loadTimetable();
  } catch (error: any) {
    console.error("Erreur lors de l'import CSV :", error);
    const message =
      error.response?.data?.message || "Une erreur est survenue lors de l'importation.";
    alert(Array.isArray(message) ? message.join('\n') : message);
  } finally {
    importing.value = false;
    target.value = '';
  }
}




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
                  <div>
                    <!-- Input fichier masqué -->
                    <input
                      ref="fileInput"
                      type="file"
                      accept=".csv"
                      class="hidden"
                      style="display: none;"
                      @change="handleFileUpload"
                    />

                    <!-- Bouton déclencheur -->
                    <button
                      v-if="!isReaderOrExtended"
                      type="button"
                      class="generate-button"
                      :disabled="importing"
                      @click="triggerFileInput"
                    >
                      <span v-if="!importing">Importer le prévisionnel en csv</span>
                      <span v-else>Importation en cours…</span>
                    </button>
                  </div>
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
    />
</template>
<style>
.generate-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  background: white;
  font-weight: 600;
  font-size: 0.875rem;
  color: #374151;
  transition: all 0.2s ease;
  cursor: pointer;
}

.generate-button:hover:enabled {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
  transform: translateY(-1px);
}

.generate-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

</style>
