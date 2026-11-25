<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute } from 'vue-router';
import SectionTabs from '@/ui/navigation/SectionTabs.vue';
import { sidebarMenuItems } from '@/config/navigation';
import MainLayout from '@/layouts/MainLayout.vue';
import AddYearPopup from '@/features/years/AddYearPopup.vue';
import CsvImportReport from '@/features/calendar/CsvImportReport.vue';
import type { CsvImportResult } from '@unilim-edt/shared';
import Icon from '@/ui/Icon.vue';
import { isAxiosError } from 'axios';
import { api, errorMessage } from '@/api/client';
import Filter from '@/ui/Filter.vue';
import { useYearsStore } from '@/stores/yearsStore';
import { useAuthStore } from '@/stores/authStore';
import { useLabelsStore } from '@/stores/labelsStore';

interface CreatedTeaching {
  id: number;
  title: string;
  apogeeCode: string;
}

const totalFileLines = ref(0);
const createdTeachings = ref<CreatedTeaching[]>([]);
const showCodeModal = ref(false);
// Dernier import terminé : la bande des cours non importés s'affiche tant qu'on ne la ferme pas
const importReport = ref<CsvImportResult | null>(null);

const auth = useAuthStore();
const labelsStore = useLabelsStore();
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

const currentSection = computed(() =>
  sidebarMenuItems.find((item) => item.route === currentPath.value),
);

const getCurrentSubmenu = () => currentSection.value?.submenu;

// Titre de la section au-dessus des onglets. Les pages des Configurations portent chacune leur
// propre titre (« Gestion des utilisateurs »…), comme dans la maquette : pas de second titre.
const sectionTitle = computed(() => {
  const item = currentSection.value;
  if (!item || isConfigurationsRoute.value) return '';
  return labelsStore.getLabel(item.label) || item.label;
});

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

    const response = await api.post<CsvImportResult>(`/years/${currentYearId}/slots/csv`, formData);

    const result = response.data;

    // 3. Gestion du résultat : la bande liste les cours non importés (capacité d'une semaine),
    // elle remplace l'alert de fin ; sans cours écarté, l'alert reste.
    const hasSkipped = result.skippedSlots.length > 0;
    importReport.value = hasSkipped ? result : null;

    if (result.createdTeachings.length) {
      createdTeachings.value = result.createdTeachings;

      if (!hasSkipped) {
        alert(
          ` Importation terminée : ${result.importedCount} / ${totalFileLines.value} créneaux importés.\n\n⚠️ ${createdTeachings.value.length} nouvelle(s) matière(s) créée(s) !`,
        );
      }

      // Affiche la modale
      showCodeModal.value = true;
    } else if (!hasSkipped) {
      alert(
        ` Importation réussie : ${result.importedCount} / ${totalFileLines.value} créneaux importés.`,
      );
    }

    // await loadTimetable();
  } catch (error) {
    console.error("Erreur lors de l'import CSV :", error);
    alert(errorMessage(error));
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
      <header class="flex flex-col gap-3 pt-2 flex-shrink-0">
        <div class="page-head" :class="{ 'justify-end': !sectionTitle }">
          <h1 v-if="sectionTitle" class="page-title">{{ sectionTitle }}</h1>
          <div class="flex flex-wrap items-center gap-2">
            <Filter
              :selected-item-name="selectedYear"
              :has-border="true"
              label="Année"
              @previous="handlePreviousYear"
              @next="handleNextYear"
            />
            <button
              v-if="!isReaderOrExtended"
              type="button"
              class="btn btn-icon"
              aria-label="Ajouter une année"
              title="Ajouter une année"
              @click="handleAddYear"
            >
              <Icon name="Plus" :size="16" color="currentColor" />
            </button>
            <template v-if="!isConfigurationsRoute && !isReaderOrExtended">
              <input
                ref="fileInput"
                type="file"
                accept=".csv"
                class="hidden"
                @change="handleFileUpload"
              />
              <button
                type="button"
                class="btn"
                :disabled="importing"
                title="Importer le prévisionnel en CSV"
                aria-label="Importer le prévisionnel en CSV"
                @click="triggerFileInput"
              >
                <Icon name="Upload" :size="16" color="currentColor" />
                <span v-if="!importing">CSV</span>
                <span v-else>Importation en cours…</span>
              </button>
            </template>
          </div>
        </div>
        <SectionTabs
          v-if="!isReaderOrExtended && getCurrentSubmenu()"
          :items="getCurrentSubmenu()!"
        />
      </header>
      <CsvImportReport
        v-if="importReport"
        :result="importReport"
        class="flex-shrink-0"
        @close="importReport = null"
      />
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
                :aria-label="`Code Apogée de ${teaching.title}`"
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
