<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute } from 'vue-router';
import HeaderMenu from '@/ui/navigation/HeaderMenu.vue';
import { sidebarMenuItems } from '@/config/navigation';
import MainLayout from '@/layouts/MainLayout.vue';
import AddYearPopup from '@/features/years/AddYearPopup.vue';
import IconButton from '@/ui/IconButton.vue';
import { isAxiosError } from 'axios';
import { api } from '@/api/client';
import Filter from '@/ui/Filter.vue';
import { useYearsStore } from '@/stores/yearsStore';
import { useAuthStore } from '@/stores/authStore';

interface CreatedTeaching {
  id: number;
  title: string;
  apogeeCode: string;
}

const totalFileLines = ref(0);
const createdTeachings = ref<CreatedTeaching[]>([]);
const showCodeModal = ref(false);

const auth = useAuthStore();
const yearsStore = useYearsStore();
const route = useRoute();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

const currentPath = computed(() => route.path.split('/')[1] || '');
const isConfigurationsRoute = computed(() => route.path.startsWith('/configurations'));
const showAddYearPopup = ref(false);
const importing = ref(false);
interface ApiErrorBody {
  message?: string;
  details?: { path: string; message: string }[];
}
const APOGEE_CODE_MAX_LENGTH = 10;

const selectedYear = computed(() => yearsStore.selectedYear);

const handlePreviousYear = () => {
  yearsStore.selectPrevious();
};

const handleNextYear = () => {
  yearsStore.selectNext();
};

const getCurrentSubmenu = () => {
  const currentItem = sidebarMenuItems.find((item) => item.route === currentPath.value);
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
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    totalFileLines.value = lines.length > 0 ? lines.length - 1 : 0; // -1 pour l'en-tête

    const currentYearId = yearsStore.selectedYearId;

    if (!currentYearId) {
      alert("Un problème est survenu lors de la récupération de l'année actuelle");
      return;
    }

    // 2. Envoi du fichier
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post(`/years/${currentYearId}/slots/csv`, formData);

    const result = response.data;

    // 3. Gestion du résultat et ouverture de la modale si nécessaire
    if (result.createdTeachings && result.createdTeachings.length > 0) {
      createdTeachings.value = result.createdTeachings;

      alert(
        ` Importation terminée : ${result.importedCount} / ${totalFileLines.value} créneaux importés.\n\n⚠️ ${createdTeachings.value.length} nouvelle(s) matière(s) créée(s) !`,
      );

      // Affiche la modale
      showCodeModal.value = true;
    } else {
      alert(
        ` Importation réussie : ${result.importedCount} / ${totalFileLines.value} créneaux importés.`,
      );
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
  const codes = createdTeachings.value.map((t) => t.apogeeCode.trim());
  if (codes.some((code) => code.startsWith('XXX'))) {
    alert(
      "Veuillez remplacer tous les codes temporaires commençant par 'XXX' par les vrais codes Apogée.",
    );
    return;
  }
  if (codes.some((code) => code.length === 0 || code.length > APOGEE_CODE_MAX_LENGTH)) {
    alert(`Un code Apogée fait entre 1 et ${APOGEE_CODE_MAX_LENGTH} caractères.`);
    return;
  }
  if (new Set(codes).size !== codes.length) {
    alert('Deux matières ne peuvent pas avoir le même code Apogée.');
    return;
  }

  try {
    // Seul le code change : l'API accepte une mise à jour partielle, on n'envoie pas le reste.
    await Promise.all(
      createdTeachings.value.map((t) =>
        api.patch(`/teachings/${t.id}`, { apogeeCode: t.apogeeCode.trim() }),
      ),
    );

    alert('Les codes Apogée ont été mis à jour.');
    showCodeModal.value = false;
    createdTeachings.value = [];
  } catch (error) {
    const data = isAxiosError<ApiErrorBody>(error) ? error.response?.data : undefined;
    console.error('Erreur lors de la mise à jour des codes :', data ?? error);
    // L'API détaille le champ refusé dans `details` ; `message` seul reste vague.
    const details = (data?.details ?? []).map((d) => `${d.path} : ${d.message}`);
    const message = data?.message || 'Erreur lors de la mise à jour des codes.';
    alert([message, ...details].join('\n'));
  }
}
</script>

<template>
  <MainLayout>
    <div class="flex flex-col gap-3 sm:gap-5 h-full min-h-0">
      <div
        class="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 md:gap-y-5 px-1 sm:px-2 pt-0 flex-shrink-0"
      >
        <!-- Dès 768 px les onglets ne rétrécissent plus sous leur contenu (le bouton « masquer »
             dépasse de leur bord, ils ne peuvent donc pas défiler) : sans place, le groupe de droite
             passe à la ligne au lieu d'être recouvert (#376). -->
        <div class="flex-1 min-w-0 md:min-w-max max-w-full overflow-x-auto md:overflow-visible">
          <HeaderMenu
            v-if="!isReaderOrExtended && getCurrentSubmenu()"
            :items="getCurrentSubmenu()!"
          />
        </div>
        <div class="flex items-center gap-2 sm:gap-3 flex-shrink-0 self-end sm:self-auto ml-auto">
          <Filter
            :selected-item-name="selectedYear"
            :has-border="true"
            @previous="handlePreviousYear"
            @next="handleNextYear"
          />
          <IconButton
            v-if="!isReaderOrExtended && !isConfigurationsRoute"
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
            title="Ajouter une année"
            @click="handleAddYear"
          />
          <div v-if="!isConfigurationsRoute">
            <!-- Input fichier masqué -->
            <input
              ref="fileInput"
              type="file"
              accept=".csv"
              class="hidden"
              style="display: none"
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
      <div class="content w-full flex-1 min-h-0 overflow-y-auto pb-6">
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

  <!-- Modale des codes Apogée manquants -->
  <div
    v-if="showCodeModal"
    class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
  >
    <div class="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
      <h2 class="text-xl font-bold mb-4">Nouvelles matières détectées</h2>
      <p class="mb-6 text-gray-600">
        Ces matières n'existaient pas en base et ont été créées automatiquement.<br />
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
          <tr
            v-for="teaching in createdTeachings"
            :key="teaching.id"
            class="border-b border-gray-100"
          >
            <td class="p-2 font-medium">{{ teaching.title }}</td>
            <td class="p-2">
              <input
                v-model="teaching.apogeeCode"
                type="text"
                class="w-full border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-blue-300 transition-colors"
                :class="{
                  'border-red-500 bg-red-50': teaching.apogeeCode.startsWith('XXX'),
                  'border-gray-300': !teaching.apogeeCode.startsWith('XXX'),
                }"
              />
            </td>
          </tr>
        </tbody>
      </table>

      <div class="flex justify-end">
        <button
          class="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded transition-colors"
          @click="saveApogeeCodes"
        >
          Enregistrer les codes
        </button>
      </div>
    </div>
  </div>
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
