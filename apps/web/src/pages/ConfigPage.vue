<template>
  <ConfigLayout>
    <div class="config-page-container flex flex-col h-full max-h-[calc(100vh-2rem)]">
      <div class="config-page flex-1 overflow-y-auto min-h-0 p-3 sm:p-6 lg:p-8">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
          <!-- Section 1 : Calendrier Prévisionnel -->
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 sm:p-6">
            <h2
              class="text-base sm:text-lg font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2"
            >
              <span class="w-2.5 h-2.5 rounded-full bg-pink-500"></span>
              Calendrier Prévisionnel
            </h2>
            <div class="flex flex-col gap-2">
              <div
                v-for="label in calendarLabels"
                :key="label.id"
                class="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 py-2 border-b border-slate-100 last:border-b-0"
              >
                <span class="text-sm font-medium text-slate-700 flex-1">{{
                  label.original_name
                }}</span>
                <input
                  v-model="labelValues[label.id]"
                  type="text"
                  class="w-full sm:w-64 px-3 py-2 text-sm bg-slate-50 focus:bg-white border border-slate-300 focus:border-pink-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-100 transition"
                  :placeholder="label.original_name"
                />
              </div>
            </div>
          </div>

          <!-- Section 2 : Enseignants & Enseignements -->
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 sm:p-6">
            <h2
              class="text-base sm:text-lg font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2"
            >
              <span class="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
              Enseignants & Enseignements
            </h2>
            <div class="flex flex-col gap-2">
              <div
                v-for="label in teachingLabels"
                :key="label.id"
                class="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 py-2 border-b border-slate-100 last:border-b-0"
              >
                <span class="text-sm font-medium text-slate-700 flex-1">{{
                  label.original_name
                }}</span>
                <input
                  v-model="labelValues[label.id]"
                  type="text"
                  class="w-full sm:w-64 px-3 py-2 text-sm bg-slate-50 focus:bg-white border border-slate-300 focus:border-pink-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-100 transition"
                  :placeholder="label.original_name"
                />
              </div>
            </div>
          </div>

          <!-- Section 3 : Groupes -->
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 sm:p-6">
            <h2
              class="text-base sm:text-lg font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2"
            >
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              Groupes & Promotions
            </h2>
            <div class="flex flex-col gap-2">
              <div
                v-for="label in groupLabels"
                :key="label.id"
                class="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 py-2 border-b border-slate-100 last:border-b-0"
              >
                <span class="text-sm font-medium text-slate-700 flex-1">{{
                  label.original_name
                }}</span>
                <input
                  v-model="labelValues[label.id]"
                  type="text"
                  class="w-full sm:w-64 px-3 py-2 text-sm bg-slate-50 focus:bg-white border border-slate-300 focus:border-pink-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-100 transition"
                  :placeholder="label.original_name"
                />
              </div>
            </div>
          </div>

          <!-- Section 4 : Menu Latéral -->
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 sm:p-6">
            <h2
              class="text-base sm:text-lg font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2"
            >
              <span class="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
              Menu Latéral
            </h2>
            <div class="flex flex-col gap-2">
              <div
                v-for="label in sidebarLabels"
                :key="label.id"
                class="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 py-2 border-b border-slate-100 last:border-b-0"
              >
                <span class="text-sm font-medium text-slate-700 flex-1">{{
                  label.original_name
                }}</span>
                <input
                  v-model="labelValues[label.id]"
                  type="text"
                  class="w-full sm:w-64 px-3 py-2 text-sm bg-slate-50 focus:bg-white border border-slate-300 focus:border-pink-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-100 transition"
                  :placeholder="label.original_name"
                />
              </div>
            </div>
          </div>

          <!-- Section 5 : Menu du Haut (Sous-menu) -->
          <div
            class="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 sm:p-6 lg:col-span-2"
          >
            <h2
              class="text-base sm:text-lg font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2"
            >
              <span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              Menu Supérieur (Onglets de navigation)
            </h2>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div
                v-for="label in topMenuLabels"
                :key="label.id"
                class="flex flex-col gap-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
              >
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">{{
                  label.original_name
                }}</span>
                <input
                  v-model="labelValues[label.id]"
                  type="text"
                  class="w-full px-3 py-2 text-sm bg-white border border-slate-300 focus:border-pink-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-100 transition"
                  :placeholder="label.original_name"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Barre de validation fixe en bas -->
      <div
        class="p-4 bg-white/90 backdrop-blur-xs border-t border-slate-200 flex flex-wrap items-center justify-between sm:justify-end gap-3 flex-shrink-0"
      >
        <button
          type="button"
          :disabled="isSaving"
          class="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-xl transition cursor-pointer"
          title="Rétablir tous les libellés à leurs valeurs d'origine"
          @click="handleResetToDefaults"
        >
          Rétablir les valeurs par défaut
        </button>

        <span
          v-if="saveSuccess"
          class="text-sm font-semibold text-emerald-600 flex items-center gap-1.5 animate-fade-in"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M5 13l4 4L19 7"
            />
          </svg>
          Modifications enregistrées !
        </span>
        <button
          type="button"
          :disabled="isSaving"
          class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-sm hover:shadow transition flex items-center gap-2 cursor-pointer"
          @click="handleSave"
        >
          <span v-if="isSaving">Enregistrement...</span>
          <span v-else>Valider les libellés</span>
        </button>
      </div>
    </div>
  </ConfigLayout>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import ConfigLayout from '@/layouts/ConfigLayout.vue';
import { useLabelsStore } from '@/stores/labelsStore';
import { api } from '@/api/client';

interface Label {
  id: number;
  original_name: string;
  name: string | null;
}

const labelsStore = useLabelsStore();
const labelValues = ref<{ [key: number]: string }>({});
const isSaving = ref(false);
const saveSuccess = ref(false);

// Grouper les labels par catégorie
const groupLabels = computed(() => {
  return labelsStore.labels.filter((label: Label) =>
    ['Promotion', 'Groupe', 'Demi-groupe'].includes(label.original_name),
  );
});

const teachingLabels = computed(() => {
  return labelsStore.labels.filter((label: Label) =>
    ['Enseignants', 'Enseignements', 'Mode Enseignants', 'Mode Enseignements'].includes(
      label.original_name,
    ),
  );
});

const calendarLabels = computed(() => {
  return labelsStore.labels.filter((label: Label) =>
    ['S', 'CM', 'TD', 'TP'].includes(label.original_name),
  );
});

const sidebarLabels = computed(() => {
  return labelsStore.labels.filter((label: Label) =>
    [
      'Calendrier Prévisionnel',
      'EDT',
      'Statistiques',
      'Service',
      'Configurations',
      'Déconnexion',
    ].includes(label.original_name),
  );
});

const topMenuLabels = computed(() => {
  const desiredOrder = ['Calendrier Prévisionnel', 'Enseignants/Enseignements', 'Groupes'];

  return desiredOrder
    .map((name) => labelsStore.labels.find((label: Label) => label.original_name === name))
    .filter((label): label is Label => label !== undefined);
});

const syncLabelValues = () => {
  for (const label of labelsStore.labels) {
    labelValues.value[label.id] = label.name || label.original_name;
  }
};

onMounted(async () => {
  await labelsStore.fetchLabels(true);
  syncLabelValues();
});

const handleResetToDefaults = async () => {
  try {
    isSaving.value = true;
    let hasChanges = false;
    for (const label of labelsStore.labels) {
      if (label.name !== null && label.name !== label.original_name) {
        await api.patch(`/labels/${label.id}`, {
          customName: null,
        });
        hasChanges = true;
      }
      labelValues.value[label.id] = label.original_name;
    }
    if (hasChanges) {
      await labelsStore.fetchLabels(true);
      syncLabelValues();
    }
    saveSuccess.value = true;
    setTimeout(() => {
      saveSuccess.value = false;
    }, 3000);
  } catch (error) {
    console.error('Erreur lors de la réinitialisation:', error);
    alert('Une erreur est survenue lors de la réinitialisation des libellés');
  } finally {
    isSaving.value = false;
  }
};

const handleSave = async () => {
  try {
    isSaving.value = true;
    let hasChanges = false;
    for (const label of labelsStore.labels) {
      const currentVal = (labelValues.value[label.id] ?? '').trim();
      const existingVal = (label.name || label.original_name).trim();
      if (currentVal !== existingVal) {
        await api.patch(`/labels/${label.id}`, {
          customName: currentVal === label.original_name ? null : currentVal,
        });
        hasChanges = true;
      }
    }
    if (hasChanges) {
      await labelsStore.fetchLabels(true);
      syncLabelValues();
      saveSuccess.value = true;
      setTimeout(() => {
        saveSuccess.value = false;
      }, 3000);
    }
  } catch (error) {
    console.error('Erreur lors de la sauvegarde des labels:', error);
    alert('Une erreur est survenue lors de la sauvegarde des modifications');
  } finally {
    isSaving.value = false;
  }
};
</script>

<style scoped>
.config-page {
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}
.config-page::-webkit-scrollbar {
  width: 6px;
}
.config-page::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 6px;
}
</style>
