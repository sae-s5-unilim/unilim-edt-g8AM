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

interface CreatedTeaching {
  id: number;
  title: string;
  apogeeCode: string;
}

const totalFileLines = ref(0);
const createdTeachings = ref<CreatedTeaching[]>([]);
const showCodeModal = ref(false);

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

  importing.value = true;

  try {
    // 1. Compter les lignes du fichier côté Front (pour l'affichage)
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
    totalFileLines.value = lines.length > 0 ? lines.length - 1 : 0; // -1 pour l'en-tête

    const currentYearId = years.value[selectedYearIndex.value]?.id;

    if (!currentYearId) {
      alert("Un problème est survenu lors de la récupération de l'année actuelle");
      return;
    }

    // 2. Envoi du fichier
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post(
      `/years/${currentYearId}/slots/csv`,
      formData,
    );

    const result = response.data;

    // 3. Gestion du résultat et ouverture de la modale si nécessaire
    if (result.createdTeachings && result.createdTeachings.length > 0) {
      createdTeachings.value = result.createdTeachings;

      alert(` Importation terminée : ${result.importedCount} / ${totalFileLines.value} créneaux importés.\n\n⚠️ ${createdTeachings.value.length} nouvelle(s) matière(s) créée(s) !`);

      // Affiche la modale
      showCodeModal.value = true;
    } else {
      alert(` Importation réussie : ${result.importedCount} / ${totalFileLines.value} créneaux importés.`);
    }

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
async function saveApogeeCodes() {
  const hasMissingCodes = createdTeachings.value.some(t => t.apogeeCode.startsWith('XXX'));
  if (hasMissingCodes) {
    alert("Veuillez remplacer tous les codes temporaires commençant par 'XXX' par les vrais codes Apogée.");
    return;
  }

  try {
    await Promise.all(
      createdTeachings.value.map(async (t) => {
        // 1. On récupère la matière complète existante
        const { data: existingTeaching } = await api.get(`/teachings/${t.id}`);

        // 2. On reconstruit l'objet STRICTEMENT comme le veut Zod
        // Ajuste les noms (cmHours, tdHours...) si ton schéma Zod utilise d'autres clés
        const updatePayload = {
          title: existingTeaching.title,
          apogeeCode: t.apogeeCode, // Le nouveau code saisi par l'utilisateur
          periodId: existingTeaching.periodId ?? null, // Important s'il est nullable
          cmHours: existingTeaching.cmHoursInitial ?? 0,
          tdHours: existingTeaching.tdHoursInitial ?? 0,
          tpHours: existingTeaching.tpHoursInitial ?? 0,
        };

        // 3. On envoie uniquement ce payload épuré
        return api.patch(`/teachings/${t.id}`, updatePayload);
      })
    );

    alert("✅ Les codes Apogée ont été mis à jour avec succès !");
    showCodeModal.value = false;
    createdTeachings.value = [];
  } catch (error: any) {
    console.error("Erreur détaillée Axios :", error.response?.data);
    const message = error.response?.data?.message || "Erreur lors de la mise à jour des codes.";
    alert(Array.isArray(message) ? message.join('\n') : message);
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

    <!-- Modale des codes Apogée manquants -->
    <div v-if="showCodeModal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <h2 class="text-xl font-bold mb-4">Nouvelles matières détectées</h2>
        <p class="mb-6 text-gray-600">
          Ces matières n'existaient pas en base et ont été créées automatiquement.<br>
          Veuillez remplacer leurs codes temporaires par les véritables codes Apogée.
        </p>

        <table class="w-full mb-6 border-collapse">
          <thead>
          <tr class="border-b-2 border-gray-200">
            <th class="text-left p-2">Matière (CSV)</th>
            <th class="text-left p-2">Code Apogée</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="teaching in createdTeachings" :key="teaching.id" class="border-b border-gray-100">
            <td class="p-2 font-medium">{{ teaching.title }}</td>
            <td class="p-2">
              <input
                type="text"
                v-model="teaching.apogeeCode"
                class="w-full border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-blue-300 transition-colors"
                :class="{ 'border-red-500 bg-red-50': teaching.apogeeCode.startsWith('XXX'), 'border-gray-300': !teaching.apogeeCode.startsWith('XXX') }"
              />
            </td>
          </tr>
          </tbody>
        </table>

        <div class="flex justify-end">
          <button
            @click="saveApogeeCodes"
            class="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded transition-colors"
          >
            Enregistrer les codes
          </button>
        </div>
      </div>
    </div>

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
