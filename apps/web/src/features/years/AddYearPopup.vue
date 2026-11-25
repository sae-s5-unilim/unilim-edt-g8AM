<script setup lang="ts">
import Popup from '@/ui/popup/PopupComponent.vue';
import { ref, onMounted } from 'vue';
import { api, errorMessage } from '@/api/client';
import { SCHOOL_ZONES, type SchoolZone } from '@unilim-edt/shared';

interface Props {
  show?: boolean;
}

interface Year {
  id: number;
  name: string;
  periodicity: string;
  startDate?: string | null;
  schoolZone?: string | null;
}

defineProps<Props>();

const emit = defineEmits(['close', 'add']);

const periodicity = ref('SEMESTER');
const duplicateFromPrevious = ref(false);
const previousYear = ref('');
const yearName = ref('');
const startDate = ref('');
const schoolZone = ref<SchoolZone>('Zone A');
const years = ref<Year[]>([]);

const isSubmitting = ref(false);
const errorAlert = ref<string | null>(null);

onMounted(async () => {
  try {
    const response = await api.get('/years');
    years.value = response.data as Year[];
  } catch (error) {
    console.error('Erreur lors de la récupération des années:', error);
  }
});

const handlePreviousYearChange = () => {
  errorAlert.value = null;
  const found = years.value.find((y) => String(y.id) === String(previousYear.value));
  if (found) {
    if (found.schoolZone && (SCHOOL_ZONES as readonly string[]).includes(found.schoolZone)) {
      schoolZone.value = found.schoolZone as SchoolZone;
    }
    // Suggère automatiquement l'année universitaire suivante si le nom est du type AAAA-AAAA
    const match = found.name.match(/^(\d{4})-(\d{4})$/);
    if (match) {
      const nextStart = Number.parseInt(match[1], 10) + 1;
      const nextEnd = Number.parseInt(match[2], 10) + 1;
      yearName.value = `${nextStart}-${nextEnd}`;

      // Suggère le premier lundi de septembre de l'année suivante
      const sep1 = new Date(Date.UTC(nextStart, 8, 1));
      const day = sep1.getUTCDay();
      const daysToAdd = day === 1 ? 0 : (8 - day) % 7;
      const firstMonday = new Date(Date.UTC(nextStart, 8, 1 + daysToAdd));
      startDate.value = firstMonday.toISOString().slice(0, 10);
    }
  }
};

const handleSubmit = async () => {
  if (!yearName.value.trim()) return;

  errorAlert.value = null;
  isSubmitting.value = true;

  try {
    const payloadStartDate = startDate.value ? startDate.value : null;

    if (duplicateFromPrevious.value) {
      if (!previousYear.value) {
        errorAlert.value = 'Veuillez sélectionner une année à dupliquer.';
        isSubmitting.value = false;
        return;
      }
      await api.post(`/years/${previousYear.value}/clone`, {
        name: yearName.value.trim(),
        startDate: payloadStartDate,
        schoolZone: schoolZone.value,
      });
    } else {
      if (!periodicity.value) {
        errorAlert.value = 'Veuillez choisir une périodicité.';
        isSubmitting.value = false;
        return;
      }
      await api.post('/years', {
        name: yearName.value.trim(),
        periodicity: periodicity.value,
        weekCount: 38,
        startDate: payloadStartDate ?? undefined,
        schoolZone: schoolZone.value,
      });
    }
    emit('add');
    emit('close');
    window.location.reload();
  } catch (error) {
    errorAlert.value = errorMessage(error);
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <Popup title="Nouvelle année" :show="show" @close="$emit('close')">
    <form class="flex flex-col gap-4 text-sm" @submit.prevent="handleSubmit">
      <!-- Message d'erreur visible en cas de conflit de nom ou autre problème -->
      <div
        v-if="errorAlert"
        class="rounded-ctl bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 text-xs flex items-center justify-between"
      >
        <span>{{ errorAlert }}</span>
        <button
          type="button"
          class="text-rose-600 hover:text-rose-800 font-bold ml-2"
          @click="errorAlert = null"
        >
          ✕
        </button>
      </div>

      <div role="radiogroup" aria-labelledby="year-duplicate" class="flex items-center gap-4">
        <span id="year-duplicate" class="text-base font-medium"
          >Dupliquer une année précédente</span
        >
        <label class="flex items-center gap-1.5 cursor-pointer">
          <input
            v-model="duplicateFromPrevious"
            type="radio"
            name="duplicate_from_previous"
            :value="true"
            class="w-4 h-4 text-indigo-600"
          />
          Oui
        </label>
        <label class="flex items-center gap-1.5 cursor-pointer">
          <input
            v-model="duplicateFromPrevious"
            type="radio"
            name="duplicate_from_previous"
            :value="false"
            class="w-4 h-4 text-indigo-600"
          />
          Non
        </label>
      </div>

      <!-- Duplication : choix de l'année source -->
      <div v-if="duplicateFromPrevious" class="flex flex-col gap-1.5">
        <label for="year-previous" class="font-medium text-slate-800">Année à dupliquer</label>
        <select
          id="year-previous"
          v-model="previousYear"
          name="previous_year_id"
          class="border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          required
          @change="handlePreviousYearChange"
        >
          <option value="" disabled selected>Sélectionner une année</option>
          <option v-for="year in years" :key="year.id" :value="year.id">
            {{ year.name }}
          </option>
        </select>
      </div>

      <!-- Nouvelle année : périodicité -->
      <div v-if="!duplicateFromPrevious" class="flex flex-col gap-1.5">
        <label for="year-periodicity" class="font-medium text-slate-800">Périodicité</label>
        <select
          id="year-periodicity"
          v-model="periodicity"
          name="periodicity"
          class="border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          required
        >
          <option value="SEMESTER">Semestre</option>
          <option value="TRIMESTER">Trimestre</option>
        </select>
      </div>

      <!-- Nom de l'année -->
      <div class="flex flex-col gap-1.5">
        <label for="year-name" class="font-medium text-slate-800">Nom de la nouvelle année</label>
        <input
          id="year-name"
          v-model="yearName"
          type="text"
          name="name"
          class="border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          placeholder="ex: 2025-2026"
          pattern=".*\S.*"
          required
        />
      </div>

      <!-- Zone scolaire -->
      <div class="flex flex-col gap-1.5">
        <label for="year-zone" class="font-medium text-slate-800"
          >Zone scolaire (calendrier des vacances)</label
        >
        <select
          id="year-zone"
          v-model="schoolZone"
          name="schoolZone"
          class="border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          required
        >
          <option v-for="z in SCHOOL_ZONES" :key="z" :value="z">
            {{ z }}
          </option>
        </select>
      </div>

      <!-- Date de rentrée -->
      <div class="flex flex-col gap-1.5">
        <label for="year-start-date" class="font-medium text-slate-800">Date de rentrée</label>
        <input
          id="year-start-date"
          v-model="startDate"
          type="date"
          name="startDate"
          class="border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        :disabled="isSubmitting"
        class="mt-2 w-full bg-green-500 text-white font-medium py-2 rounded-lg hover:bg-green-600 transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        <span v-if="!isSubmitting">
          {{ duplicateFromPrevious ? "Dupliquer l'année" : 'Créer cette année' }}
        </span>
        <span v-else>Création et synchronisation en cours…</span>
      </button>
    </form>
  </Popup>
</template>
