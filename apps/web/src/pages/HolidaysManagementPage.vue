<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import type { Holiday, Week, Year } from '@unilim-edt/shared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import DeleteConfirmationPopup from '@/ui/popup/DeleteConfirmationPopup.vue';
import FormActions from '@/ui/form/FormActions.vue';
import FormButton from '@/ui/FormButton.vue';
import FormField from '@/ui/form/FormField.vue';
import IconButton from '@/ui/IconButton.vue';
import Icon from '@/ui/Icon.vue';
import { themeColors } from '@/css/theme';
import { useYearsStore } from '@/stores/yearsStore';
import { useHolidaysService } from '@/services/holidaysService';
import { api, errorMessage } from '@/api/client';

const yearsStore = useYearsStore();
const holidaysService = useHolidaysService();

const loading = ref(false);
const syncing = ref(false);
const savingConfig = ref(false);

const feedbackMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null);

const holidays = ref<Holiday[]>([]);
const weeks = ref<Week[]>([]);
const startDateInput = ref<string>('');
const selectedZone = ref<string>('Zone A');

const availableZones = [
  { id: 'Zone A', label: 'Zone A (Limoges, Bordeaux, Lyon, Clermont-Ferrand…)' },
  { id: 'Zone B', label: 'Zone B (Marseille, Lille, Nantes, Rennes, Strasbourg…)' },
  { id: 'Zone C', label: 'Zone C (Paris, Créteil, Versailles, Toulouse, Montpellier)' },
  { id: 'Corse', label: 'Corse' },
];

// Onglet actif : 'feries' | 'vacances' | 'calendrier'
const activeTab = ref<'feries' | 'vacances' | 'calendrier'>('feries');

// Modale d'ajout / modification
const isEditModalOpen = ref(false);
const editingHoliday = ref<Holiday | null>(null);
const holidayForm = ref({
  name: '',
  startDate: '',
  endDate: '',
  isVacation: false,
  isActive: true,
});

// Modale de confirmation de suppression (style Groupes)
const isDeleteConfirmationPopupVisible = ref(false);
const holidayToDelete = ref<Holiday | null>(null);

const inputClass =
  'rounded-ctl border border-slate-300 bg-white px-3 py-1.5 text-sm text-ink placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

function showFeedback(type: 'success' | 'error', text: string) {
  feedbackMessage.value = { type, text };
  if (type === 'success') {
    setTimeout(() => {
      if (feedbackMessage.value?.text === text) feedbackMessage.value = null;
    }, 4500);
  }
}

async function loadData() {
  const yearId = yearsStore.selectedYearId;
  if (!yearId) return;

  loading.value = true;
  feedbackMessage.value = null;

  try {
    const [hList, wList, yRes] = await Promise.all([
      holidaysService.getHolidays(yearId),
      holidaysService.getWeeks(yearId),
      api.get<Year>(`/years/${yearId}`),
    ]);

    holidays.value = hList;
    weeks.value = wList;
    startDateInput.value = yRes.data.startDate ?? '';
    selectedZone.value = yRes.data.schoolZone ?? 'Zone A';
  } catch (err) {
    showFeedback('error', errorMessage(err));
  } finally {
    loading.value = false;
  }
}

async function handleSaveConfig() {
  const yearId = yearsStore.selectedYearId;
  if (!yearId) return;

  savingConfig.value = true;
  try {
    const val = startDateInput.value ? startDateInput.value : null;
    await holidaysService.updateYearConfig(yearId, {
      startDate: val,
      schoolZone: selectedZone.value,
    });
    const updatedWeeks = await holidaysService.recalculateWeeks(yearId);
    weeks.value = updatedWeeks;
    showFeedback(
      'success',
      `Configuration enregistrée (${selectedZone.value}, rentrée le ${val ? formatShortDate(val) : 'non définie'}) et calendrier recalculé.`,
    );
  } catch (err) {
    showFeedback('error', errorMessage(err));
  } finally {
    savingConfig.value = false;
  }
}

async function handleSyncOfficial() {
  const yearId = yearsStore.selectedYearId;
  if (!yearId) return;

  syncing.value = true;
  feedbackMessage.value = null;

  try {
    const res = await holidaysService.syncHolidays(yearId, selectedZone.value);
    holidays.value = res.holidays;
    weeks.value = await holidaysService.getWeeks(yearId);
    showFeedback(
      'success',
      `Synchronisation réussie (${res.holidays.length} jours fériés et vacances pour la ${selectedZone.value}).`,
    );
  } catch (err) {
    showFeedback('error', errorMessage(err));
  } finally {
    syncing.value = false;
  }
}

async function handleToggleActive(holiday: Holiday) {
  try {
    const updated = await holidaysService.updateHoliday(holiday.id, {
      isActive: !holiday.isActive,
    });
    const idx = holidays.value.findIndex((h) => h.id === holiday.id);
    if (idx !== -1) holidays.value[idx] = updated;

    if (holiday.isVacation) {
      const yearId = yearsStore.selectedYearId;
      if (yearId) {
        weeks.value = await holidaysService.recalculateWeeks(yearId);
      }
    }
  } catch (err) {
    showFeedback('error', errorMessage(err));
  }
}

function openCreateModal(forceVacation = false) {
  editingHoliday.value = null;
  const today = new Date().toISOString().slice(0, 10);
  holidayForm.value = {
    name: '',
    startDate: today,
    endDate: today,
    isVacation: forceVacation || activeTab.value === 'vacances',
    isActive: true,
  };
  isEditModalOpen.value = true;
}

function openEditModal(holiday: Holiday) {
  editingHoliday.value = holiday;
  holidayForm.value = {
    name: holiday.name,
    startDate: holiday.startDate,
    endDate: holiday.endDate,
    isVacation: holiday.isVacation,
    isActive: holiday.isActive,
  };
  isEditModalOpen.value = true;
}

function closeEditModal() {
  isEditModalOpen.value = false;
  editingHoliday.value = null;
}

async function handleSaveHoliday() {
  const yearId = yearsStore.selectedYearId;
  if (!yearId) return;

  if (!holidayForm.value.name.trim()) {
    showFeedback('error', "L'intitulé est obligatoire.");
    return;
  }
  if (!holidayForm.value.startDate || !holidayForm.value.endDate) {
    showFeedback('error', 'Les dates sont obligatoires.');
    return;
  }

  try {
    if (editingHoliday.value) {
      const updated = await holidaysService.updateHoliday(editingHoliday.value.id, {
        name: holidayForm.value.name,
        startDate: holidayForm.value.startDate,
        endDate: holidayForm.value.endDate,
        isVacation: holidayForm.value.isVacation,
        isActive: holidayForm.value.isActive,
      });
      const idx = holidays.value.findIndex((h) => h.id === editingHoliday.value!.id);
      if (idx !== -1) holidays.value[idx] = updated;
      showFeedback('success', `« ${updated.name} » a été mis à jour.`);
    } else {
      const created = await holidaysService.createHoliday(yearId, {
        name: holidayForm.value.name,
        startDate: holidayForm.value.startDate,
        endDate: holidayForm.value.endDate,
        isVacation: holidayForm.value.isVacation,
        isActive: holidayForm.value.isActive,
      });
      holidays.value.push(created);
      showFeedback('success', `« ${created.name} » a été ajouté.`);
    }

    if (holidayForm.value.isVacation) {
      weeks.value = await holidaysService.recalculateWeeks(yearId);
    }
    closeEditModal();
  } catch (err) {
    showFeedback('error', errorMessage(err));
  }
}

function openDeleteModal(holiday: Holiday) {
  holidayToDelete.value = holiday;
  isDeleteConfirmationPopupVisible.value = true;
}

function handleDeleteFromEdit() {
  if (editingHoliday.value) {
    holidayToDelete.value = editingHoliday.value;
    closeEditModal();
    isDeleteConfirmationPopupVisible.value = true;
  }
}

function hideDeleteConfirmationPopup() {
  isDeleteConfirmationPopupVisible.value = false;
  holidayToDelete.value = null;
}

async function handleConfirmDelete() {
  if (!holidayToDelete.value) return;
  const item = holidayToDelete.value;
  try {
    await holidaysService.deleteHoliday(item.id);
    holidays.value = holidays.value.filter((h) => h.id !== item.id);
    if (item.isVacation) {
      const yearId = yearsStore.selectedYearId;
      if (yearId) {
        weeks.value = await holidaysService.recalculateWeeks(yearId);
      }
    }
    showFeedback('success', `« ${item.name} » a été supprimé.`);
    hideDeleteConfirmationPopup();
  } catch (err) {
    showFeedback('error', errorMessage(err));
  }
}

// Helpers de formatage (sans font-mono)
function formatDateFr(isoDate: string | null): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return d.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// Listes séparées et ordonnées
const holidaysList = computed(() => {
  return holidays.value
    .filter((h) => !h.isVacation)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
});

const vacationsList = computed(() => {
  return holidays.value
    .filter((h) => h.isVacation)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
});

// Pour un jour férié : dans quelle semaine de cours tombe-t-il ?
function getHolidayWeek(holiday: Holiday): string {
  if (weeks.value.length === 0) return '-';
  const hDate = holiday.startDate;
  const match = weeks.value.find((w) => {
    if (!w.startDate || !w.endDate) return false;
    return hDate >= w.startDate && hDate <= w.endDate;
  });
  return match ? `Semaine ${match.number}` : 'Hors période de cours';
}

// Pour une période de vacances : entre quelles semaines s'intercale-t-elle ?
function getVacationInterruption(vacation: Holiday): string {
  if (weeks.value.length === 0) return '-';
  const vStart = vacation.startDate;
  const vEnd = vacation.endDate;

  const beforeWeek = [...weeks.value].reverse().find((w) => w.endDate && w.endDate <= vStart);
  const afterWeek = weeks.value.find((w) => w.startDate && w.startDate >= vEnd);

  if (beforeWeek && afterWeek) {
    return `Entre S${beforeWeek.number} et S${afterWeek.number}`;
  }
  if (beforeWeek) {
    return `Après S${beforeWeek.number}`;
  }
  if (afterWeek) {
    return `Avant S${afterWeek.number}`;
  }
  return 'Hors calendrier';
}

function getVacationDuration(vacation: Holiday): string {
  const s = new Date(vacation.startDate).getTime();
  const e = new Date(vacation.endDate).getTime();
  const days = Math.round((e - s) / (24 * 3600 * 1000)) + 1;
  const nbWeeks = Math.round(days / 7);
  if (nbWeeks >= 1 && Math.abs(days - nbWeeks * 7) <= 2) {
    return `${nbWeeks} sem. (${days} j)`;
  }
  return `${days} jours`;
}

// Pour chaque semaine : jours fériés qui y tombent
function getHolidaysInWeek(week: Week): Holiday[] {
  if (!week.startDate || !week.endDate) return [];
  const wStart = week.startDate;
  const wEnd = week.endDate;
  return holidays.value.filter((h) => {
    if (h.isVacation || !h.isActive) return false;
    return h.startDate >= wStart && h.startDate <= wEnd;
  });
}

// Pour chaque semaine : vacances actives débutant après cette semaine
function getVacationAfterWeek(week: Week): Holiday | undefined {
  if (!week.endDate) return undefined;
  const nextWeek = weeks.value.find((w) => w.number === week.number + 1);
  if (!nextWeek || !nextWeek.startDate) return undefined;

  return vacationsList.value.find((v) => {
    if (!v.isActive) return false;
    return v.startDate >= week.endDate! && v.endDate <= nextWeek.startDate!;
  });
}

watch(
  () => yearsStore.selectedYearId,
  (newId) => {
    if (newId) void loadData();
  },
);

onMounted(() => {
  if (!yearsStore.isLoaded) {
    void yearsStore.fetchYears().then(() => void loadData());
  } else {
    void loadData();
  }
});
</script>

<template>
  <AdminLayout>
    <div class="flex flex-col gap-4 py-2 text-ink">
      <!-- En-tête de page -->
      <div class="page-head flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 class="page-title text-xl font-bold text-ink">Jours fériés et vacances</h1>
          <p class="text-xs text-ink-muted mt-0.5">
            Calendrier universitaire pour l'année {{ yearsStore.selectedYear }}. Les jours fériés
            actifs interdisent tout cours.
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn btn-sm bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
            :disabled="syncing || loading"
            @click="handleSyncOfficial"
          >
            <Icon name="CloudDownload" :size="15" />
            <span v-if="!syncing">Synchroniser (data.gouv.fr)</span>
            <span v-else>Synchronisation…</span>
          </button>
          <button type="button" class="btn btn-sm btn-primary" @click="openCreateModal(false)">
            <Icon name="Plus" :size="15" />
            Ajouter une date
          </button>
        </div>
      </div>

      <!-- Message retour feedback -->
      <div
        v-if="feedbackMessage"
        :class="[
          'rounded-ctl px-4 py-2.5 text-sm flex items-center justify-between transition-all',
          feedbackMessage.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            : 'bg-rose-50 text-rose-800 border border-rose-200',
        ]"
      >
        <div class="flex items-center gap-2">
          <Icon
            :name="feedbackMessage.type === 'success' ? 'CheckCircle2' : 'AlertCircle'"
            :size="16"
          />
          <span>{{ feedbackMessage.text }}</span>
        </div>
        <button
          type="button"
          class="text-xs opacity-75 hover:opacity-100"
          @click="feedbackMessage = null"
        >
          Fermer
        </button>
      </div>

      <!-- Paramètres : Zone et Rentrée S1 -->
      <div class="card p-3 sm:p-4 bg-white border border-slate-200">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-3">
            <div class="flex items-center gap-2">
              <label for="zone-select" class="text-xs font-semibold text-ink whitespace-nowrap">
                Zone scolaire :
              </label>
              <select id="zone-select" v-model="selectedZone" :class="[inputClass, 'w-32 text-xs']">
                <option v-for="z in availableZones" :key="z.id" :value="z.id">
                  {{ z.id }}
                </option>
              </select>
            </div>

            <div class="flex items-center gap-2">
              <label
                for="start-date-input"
                class="text-xs font-semibold text-ink whitespace-nowrap"
              >
                Rentrée (Lundi S1) :
              </label>
              <input
                id="start-date-input"
                v-model="startDateInput"
                type="date"
                :class="[inputClass, 'w-36 text-xs']"
              />
            </div>

            <button
              type="button"
              class="btn btn-sm btn-primary"
              :disabled="savingConfig"
              @click="handleSaveConfig"
            >
              <Icon name="Save" :size="14" />
              <span v-if="!savingConfig">Enregistrer</span>
              <span v-else>Calcul…</span>
            </button>
          </div>

          <div class="text-xs text-ink-muted">
            <span class="font-medium text-slate-600">Règle des vacances :</span>
            les semaines de congés ne consomment aucun numéro de semaine (S1 à S38).
          </div>
        </div>
      </div>

      <!-- Onglets : Jours fériés | Vacances | Calendrier S1..S38 -->
      <div class="flex border-b border-slate-200 gap-6 text-sm font-medium">
        <button
          type="button"
          :class="[
            'pb-2 border-b-2 transition-colors flex items-center gap-1.5',
            activeTab === 'feries'
              ? 'border-indigo-600 text-indigo-600 font-semibold'
              : 'border-transparent text-ink-muted hover:text-ink',
          ]"
          @click="activeTab = 'feries'"
        >
          <Icon name="Calendar" :size="15" />
          Jours fériés ({{ holidaysList.length }})
        </button>

        <button
          type="button"
          :class="[
            'pb-2 border-b-2 transition-colors flex items-center gap-1.5',
            activeTab === 'vacances'
              ? 'border-indigo-600 text-indigo-600 font-semibold'
              : 'border-transparent text-ink-muted hover:text-ink',
          ]"
          @click="activeTab = 'vacances'"
        >
          <Icon name="CalendarDays" :size="15" />
          Vacances scolaires ({{ vacationsList.length }})
        </button>

        <button
          type="button"
          :class="[
            'pb-2 border-b-2 transition-colors flex items-center gap-1.5',
            activeTab === 'calendrier'
              ? 'border-indigo-600 text-indigo-600 font-semibold'
              : 'border-transparent text-ink-muted hover:text-ink',
          ]"
          @click="activeTab = 'calendrier'"
        >
          <Icon name="Clock" :size="15" />
          Déroulement des 38 semaines
        </button>
      </div>

      <!-- ONGLET 1 : JOURS FÉRIÉS -->
      <div v-if="activeTab === 'feries'" class="flex flex-col gap-2">
        <div class="flex items-center justify-between text-xs text-ink-muted px-1">
          <span>Jours chômés interdisant tout cours sur cette journée.</span>
          <button type="button" class="btn btn-sm" @click="openCreateModal(false)">
            <Icon name="Plus" :size="15" />
            Ajouter un jour férié
          </button>
        </div>

        <div class="card overflow-x-auto w-full bg-white border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm" aria-label="Jours fériés">
            <thead class="bg-slate-50">
              <tr>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase w-16"
                >
                  Actif
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Date
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Intitulé du jour férié
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Semaine de cours
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-right text-xs font-semibold text-ink-muted uppercase w-24"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-if="holidaysList.length === 0">
                <td colspan="5" class="px-4 py-6 text-center text-ink-muted text-xs">
                  Aucun jour férié enregistré. Cliquez sur « Synchroniser » pour préremplir
                  automatiquement l'année.
                </td>
              </tr>
              <tr
                v-for="h in holidaysList"
                :key="h.id"
                :class="['hover:bg-slate-50/70 transition-colors', !h.isActive ? 'opacity-50' : '']"
              >
                <!-- Toggle Actif -->
                <td class="px-4 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    class="relative inline-flex h-4 w-8 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ease-in-out"
                    :class="h.isActive ? 'bg-emerald-500' : 'bg-slate-300'"
                    :title="h.isActive ? 'Désactiver' : 'Activer'"
                    @click="handleToggleActive(h)"
                  >
                    <span
                      class="pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition ease-in-out"
                      :class="h.isActive ? 'translate-x-4' : 'translate-x-0'"
                    />
                  </button>
                </td>
                <!-- Date -->
                <td class="px-4 py-2.5 whitespace-nowrap text-xs text-slate-700">
                  {{ formatDateFr(h.startDate) }}
                </td>
                <!-- Intitulé -->
                <td class="px-4 py-2.5 whitespace-nowrap font-medium text-ink">
                  {{ h.name }}
                </td>
                <!-- Semaine de cours -->
                <td class="px-4 py-2.5 whitespace-nowrap text-xs">
                  <span
                    v-if="getHolidayWeek(h) !== 'Hors période de cours'"
                    class="inline-flex items-center px-2 py-0.5 rounded font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                  >
                    {{ getHolidayWeek(h) }}
                  </span>
                  <span v-else class="text-ink-muted italic">Hors cours</span>
                </td>
                <!-- Actions avec style identique à groupes (themeColors) -->
                <td class="px-4 py-2.5 whitespace-nowrap text-right">
                  <div class="flex items-center justify-end gap-2">
                    <IconButton
                      icon-class="Pencil"
                      :bg-color="themeColors.edit.DEFAULT"
                      aria-label="Modifier"
                      title="Modifier"
                      small
                      padding="p-2"
                      :icon-size="16"
                      @click="openEditModal(h)"
                    />
                    <IconButton
                      icon-class="Trash"
                      bg-color="#FDE8E8"
                      :icon-color="themeColors.danger.DEFAULT"
                      aria-label="Supprimer"
                      title="Supprimer"
                      small
                      padding="p-2"
                      :icon-size="16"
                      @click="openDeleteModal(h)"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ONGLET 2 : VACANCES SCOLAIRES -->
      <div v-else-if="activeTab === 'vacances'" class="flex flex-col gap-2">
        <div class="flex items-center justify-between text-xs text-ink-muted px-1">
          <span
            >Périodes d'interruption des enseignements selon la {{ selectedZone }}. Les semaines de
            cours sautent ces périodes.</span
          >
          <button type="button" class="btn btn-sm" @click="openCreateModal(true)">
            <Icon name="Plus" :size="15" />
            Ajouter des vacances
          </button>
        </div>

        <div class="card overflow-x-auto w-full bg-white border border-slate-200">
          <table
            class="min-w-full divide-y divide-slate-200 text-sm"
            aria-label="Vacances scolaires"
          >
            <thead class="bg-slate-50">
              <tr>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase w-16"
                >
                  Actif
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Période de congés
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Dates (début & fin)
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Durée
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Impact sur les semaines de cours
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-right text-xs font-semibold text-ink-muted uppercase w-24"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-if="vacationsList.length === 0">
                <td colspan="6" class="px-4 py-6 text-center text-ink-muted text-xs">
                  Aucune vacance enregistrée. Cliquez sur « Synchroniser » pour charger le
                  calendrier officiel de la {{ selectedZone }}.
                </td>
              </tr>
              <tr
                v-for="v in vacationsList"
                :key="v.id"
                :class="['hover:bg-slate-50/70 transition-colors', !v.isActive ? 'opacity-50' : '']"
              >
                <!-- Toggle Actif -->
                <td class="px-4 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    class="relative inline-flex h-4 w-8 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ease-in-out"
                    :class="v.isActive ? 'bg-emerald-500' : 'bg-slate-300'"
                    :title="v.isActive ? 'Désactiver' : 'Activer'"
                    @click="handleToggleActive(v)"
                  >
                    <span
                      class="pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition ease-in-out"
                      :class="v.isActive ? 'translate-x-4' : 'translate-x-0'"
                    />
                  </button>
                </td>
                <!-- Nom -->
                <td class="px-4 py-2.5 whitespace-nowrap font-medium text-ink">
                  {{ v.name }}
                </td>
                <!-- Dates -->
                <td class="px-4 py-2.5 whitespace-nowrap text-xs text-slate-700">
                  Du {{ formatDateFr(v.startDate) }} au {{ formatDateFr(v.endDate) }}
                </td>
                <!-- Durée -->
                <td class="px-4 py-2.5 whitespace-nowrap text-xs text-slate-600">
                  {{ getVacationDuration(v) }}
                </td>
                <!-- Impact -->
                <td class="px-4 py-2.5 whitespace-nowrap text-xs">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded font-medium bg-indigo-50 text-indigo-800 border border-indigo-200"
                  >
                    {{ getVacationInterruption(v) }}
                  </span>
                </td>
                <!-- Actions avec style identique à groupes (themeColors) -->
                <td class="px-4 py-2.5 whitespace-nowrap text-right">
                  <div class="flex items-center justify-end gap-2">
                    <IconButton
                      icon-class="Pencil"
                      :bg-color="themeColors.edit.DEFAULT"
                      aria-label="Modifier"
                      title="Modifier"
                      small
                      padding="p-2"
                      :icon-size="16"
                      @click="openEditModal(v)"
                    />
                    <IconButton
                      icon-class="Trash"
                      bg-color="#FDE8E8"
                      :icon-color="themeColors.danger.DEFAULT"
                      aria-label="Supprimer"
                      title="Supprimer"
                      small
                      padding="p-2"
                      :icon-size="16"
                      @click="openDeleteModal(v)"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ONGLET 3 : CALENDRIER CHRONOLOGIQUE DES 38 SEMAINES -->
      <div v-else-if="activeTab === 'calendrier'" class="flex flex-col gap-2">
        <div class="text-xs text-ink-muted px-1">
          Enchaînement chronologique des 38 semaines d'enseignement et des périodes de congés.
        </div>

        <div class="card overflow-x-auto w-full bg-white border border-slate-200">
          <table
            class="min-w-full divide-y divide-slate-200 text-sm"
            aria-label="Déroulement des semaines"
          >
            <thead class="bg-slate-50">
              <tr>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase w-28"
                >
                  Semaine
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Période (du lundi au samedi)
                </th>
                <th
                  scope="col"
                  class="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase"
                >
                  Jours fériés dans la semaine
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <template v-for="w in weeks" :key="w.id">
                <tr class="hover:bg-slate-50/70 transition-colors">
                  <!-- Semaine -->
                  <td class="px-4 py-2 whitespace-nowrap font-bold text-ink">
                    Semaine {{ w.number }}
                    <span class="ml-1 text-xs font-normal text-ink-muted">({{ w.name }})</span>
                  </td>
                  <!-- Période -->
                  <td class="px-4 py-2 whitespace-nowrap text-xs text-slate-700">
                    <span v-if="w.startDate && w.endDate">
                      Du {{ formatShortDate(w.startDate) }} au {{ formatShortDate(w.endDate) }}
                    </span>
                    <span v-else class="text-rose-500 italic">Non calculée</span>
                  </td>
                  <!-- Jours fériés -->
                  <td class="px-4 py-2 whitespace-nowrap text-xs">
                    <div
                      v-if="getHolidaysInWeek(w).length > 0"
                      class="flex flex-wrap items-center gap-1.5"
                    >
                      <span
                        v-for="h in getHolidaysInWeek(w)"
                        :key="h.id"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-900 border border-amber-300"
                      >
                        <Icon name="AlertTriangle" :size="12" class="text-amber-700" />
                        {{ h.name }} ({{ formatShortDate(h.startDate) }})
                      </span>
                    </div>
                    <span v-else class="text-slate-400 text-xs">-</span>
                  </td>
                </tr>

                <!-- Séparateur visuel si vacances après cette semaine -->
                <tr
                  v-if="getVacationAfterWeek(w)"
                  class="bg-indigo-50/60 border-y border-indigo-100"
                >
                  <td colspan="3" class="px-4 py-2 text-xs font-semibold text-indigo-900">
                    <div class="flex items-center gap-2">
                      <Icon name="CalendarDays" :size="14" class="text-indigo-600" />
                      <span>{{ getVacationAfterWeek(w)!.name }}</span>
                      <span class="text-indigo-700 font-normal">
                        (du {{ formatShortDate(getVacationAfterWeek(w)!.startDate) }} au
                        {{ formatShortDate(getVacationAfterWeek(w)!.endDate) }} — interruption des
                        cours)
                      </span>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <!-- MODALE MODIFICATION / AJOUT (conforme au style de Groupes / FormField / FormActions) -->
      <Popup
        v-if="isEditModalOpen"
        :show="true"
        :title="
          editingHoliday
            ? holidayForm.isVacation
              ? 'Modifier les vacances'
              : 'Modifier le jour férié'
            : holidayForm.isVacation
              ? 'Ajouter des vacances'
              : 'Ajouter un jour férié'
        "
        @close="closeEditModal"
      >
        <form class="flex flex-col gap-4 text-sm" @submit.prevent="handleSaveHoliday">
          <FormField
            v-model="holidayForm.name"
            name="name"
            label="Intitulé"
            placeholder="Ex : Armistice 1918, Vacances d'Hiver…"
            required
          />

          <div class="grid grid-cols-2 gap-3">
            <div class="flex flex-col gap-1.5">
              <label for="holiday-kind" class="text-xs font-medium text-slate-700"
                >Type d'élément</label
              >
              <select
                id="holiday-kind"
                v-model="holidayForm.isVacation"
                class="rounded-ctl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option :value="false">Jour férié (1 jour)</option>
                <option :value="true">Vacances scolaires</option>
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="holiday-status" class="text-xs font-medium text-slate-700">Statut</label>
              <select
                id="holiday-status"
                v-model="holidayForm.isActive"
                class="rounded-ctl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option :value="true">Actif</option>
                <option :value="false">Désactivé</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="flex flex-col gap-1.5">
              <label for="holiday-start" class="text-xs font-medium text-slate-700"
                >Date de début</label
              >
              <input
                id="holiday-start"
                v-model="holidayForm.startDate"
                type="date"
                required
                class="rounded-ctl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="holiday-end" class="text-xs font-medium text-slate-700"
                >Date de fin</label
              >
              <input
                id="holiday-end"
                v-model="holidayForm.endDate"
                type="date"
                required
                class="rounded-ctl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <FormActions>
            <FormButton type="submit" class="bg-green-500 text-white w-full sm:w-auto">
              Sauvegarder
            </FormButton>
            <FormButton
              v-if="editingHoliday"
              type="button"
              class="bg-red-500 text-white w-full sm:w-auto"
              @click="handleDeleteFromEdit"
            >
              Supprimer
            </FormButton>
          </FormActions>
        </form>
      </Popup>

      <!-- MODALE DE CONFIRMATION DE SUPPRESSION (identique à Groupes) -->
      <DeleteConfirmationPopup
        :show="isDeleteConfirmationPopupVisible"
        @delete="handleConfirmDelete"
        @cancel="hideDeleteConfirmationPopup"
      />
    </div>
  </AdminLayout>
</template>
