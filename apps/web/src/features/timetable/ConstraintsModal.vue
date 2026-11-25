<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue';
import { api } from '@/api/client';
import {
  DEFAULT_CM_MAX_HOURS_PER_DAY,
  DEFAULT_MAX_TOLERATED_GAP_MINUTES,
  type GenerationParameters,
} from '@unilim-edt/shared';
import {
  AVOID_GROUP_GAPS,
  AVOID_TEACHER_GAPS,
  CM_DAILY_LIMIT,
  buildGenerationParameters,
  incompatibleConstraints,
  isValidCmMaxHours,
  withoutIncompatible,
} from './generationConstraints';

interface Constraint {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  /** Une préférence se coche ; une contrainte (preference = false) est obligatoire. */
  preference: boolean;
}

const props = defineProps<{
  show: boolean;
  /** Promotions de l'année : on choisit celles à générer, toutes cochées à l'ouverture. */
  promotions: readonly { id: number; label: string }[];
  /**
   * Contraintes qui ne peuvent pas s'appliquer à cette génération, avec la raison affichée :
   * leur case est grisée et décochée.
   */
  disabledConstraints?: Record<string, string>;
}>();

// Raison venant de l'écran appelant : la contrainte ne peut pas s'appliquer à cette génération.
const externalReason = (constraintId: string): string | undefined =>
  props.disabledConstraints?.[constraintId];

const emit = defineEmits<{
  close: [];
  generate: [
    constraints: string[],
    promotionIds: number[],
    parameters: Partial<GenerationParameters>,
  ];
}>();

const listId = useId();
const constraints = ref<Constraint[]>([]);
// Heures de CM maximum par jour : n'est demandé que si « Répartir les CM » est cochée
const cmMaxHours = ref<number>(DEFAULT_CM_MAX_HOURS_PER_DAY);
const cmHoursInvalid = computed(
  () => selectedConstraints.value.has(CM_DAILY_LIMIT) && !isValidCmMaxHours(cmMaxHours.value),
);
const maxToleratedGapMinutes = ref<number>(DEFAULT_MAX_TOLERATED_GAP_MINUTES);
const isGapPreferenceSelected = computed(
  () =>
    selectedConstraints.value.has(AVOID_GROUP_GAPS) ||
    selectedConstraints.value.has(AVOID_TEACHER_GAPS),
);
const gapToleranceOptions = [
  { value: 0, label: '0 min (aucun trous tolérés)' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 h' },
  { value: 90, label: '1 h 30' },
  { value: 120, label: '2 h' },
  { value: 150, label: '2 h 30' },
  { value: 180, label: '3 h' },
];
const selectedConstraints = ref<Set<string>>(new Set());
const selectedPromotions = ref<Set<number>>(new Set());
const loading = ref(false);

// À chaque ouverture, toutes les promotions sont cochées : sans rien changer, on génère tout.
watch(
  () => props.show,
  (visible) => {
    if (visible) {
      selectedPromotions.value = new Set(props.promotions.map((promotion) => promotion.id));
    }
  },
  { immediate: true },
);

const togglePromotion = (promotionId: number) => {
  if (selectedPromotions.value.has(promotionId)) {
    selectedPromotions.value.delete(promotionId);
  } else {
    selectedPromotions.value.add(promotionId);
  }
};

// Les contraintes obligatoires sont toujours appliquées : seules les préférences se choisissent.
const preferences = computed(() => constraints.value.filter((c) => c.preference));
// Deux préférences qui s'excluent (les deux « même salle ») : la seconde est grisée avec sa raison.
const incompatible = computed(() => incompatibleConstraints(selectedConstraints.value));

const disabledReason = (constraintId: string): string | undefined =>
  externalReason(constraintId) ?? incompatible.value[constraintId];

onMounted(async () => {
  try {
    loading.value = true;
    const response = await api.get<Constraint[]>('/generation/constraints');
    constraints.value = response.data;

    // Initialize selectedConstraints with the preferences that are enabled by default
    selectedConstraints.value = new Set(
      withoutIncompatible(
        response.data
          .filter((c) => c.preference && c.enabled && !externalReason(c.id))
          .map((c) => c.id),
      ),
    );
  } catch (error) {
    console.error('Erreur lors du chargement des contraintes:', error);
  } finally {
    loading.value = false;
  }
});

// Une contrainte qui devient indisponible est décochée ; redevenue disponible, elle reprend sa
// valeur par défaut.
watch(
  () => props.disabledConstraints,
  (disabled, previouslyDisabled) => {
    for (const constraintId of Object.keys(disabled ?? {})) {
      selectedConstraints.value.delete(constraintId);
    }
    for (const constraintId of Object.keys(previouslyDisabled ?? {})) {
      const constraint = constraints.value.find((c) => c.id === constraintId);
      if (!disabled?.[constraintId] && constraint?.enabled && !incompatible.value[constraintId]) {
        selectedConstraints.value.add(constraintId);
      }
    }
  },
  { immediate: true },
);

const toggleConstraint = (constraintId: string) => {
  if (disabledReason(constraintId)) return;
  if (selectedConstraints.value.has(constraintId)) {
    selectedConstraints.value.delete(constraintId);
  } else {
    selectedConstraints.value.add(constraintId);
  }
};

const handleGenerate = () => {
  if (selectedPromotions.value.size === 0 || cmHoursInvalid.value) return;
  emit(
    'generate',
    Array.from(selectedConstraints.value),
    Array.from(selectedPromotions.value),
    buildGenerationParameters(
      selectedConstraints.value,
      cmMaxHours.value,
      maxToleratedGapMinutes.value,
    ),
  );
  emit('close');
};

const handleClose = () => {
  emit('close');
};

const selectAll = () => {
  selectedConstraints.value = new Set(
    withoutIncompatible(preferences.value.filter((c) => !externalReason(c.id)).map((c) => c.id)),
  );
};

const deselectAll = () => {
  selectedConstraints.value.clear();
};
</script>

<template>
  <div
    v-if="show"
    class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
  >
    <form
      class="rounded-lg p-6 bg-white flex flex-col gap-4 w-full max-w-[600px] max-h-[80vh] overflow-y-auto shadow-lg"
      @submit.prevent="handleGenerate"
    >
      <!-- Header -->
      <div class="flex justify-between gap-10 items-center border-b border-slate-200 pb-4">
        <h1 class="text-2xl font-bold text-slate-900">Contraintes de génération</h1>
        <button
          type="button"
          class="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-red-500 text-white hover:bg-red-600 transition"
          aria-label="Fermer"
          @click="handleClose"
        >
          ✕
        </button>
      </div>

      <!-- Loading state -->
      <div v-if="loading" class="flex justify-center py-8">
        <div class="text-slate-600">⏳ Chargement des contraintes...</div>
      </div>

      <!-- Content -->
      <div v-else class="flex-1 space-y-4">
        <!-- Promotions à générer -->
        <fieldset class="constraints-list">
          <legend class="constraint-name px-1">Promotions à générer</legend>
          <p class="constraint-description">
            Les promotions décochées gardent leur emploi du temps, et les autres en tiennent compte.
          </p>
          <label
            v-for="promotion in promotions"
            :key="promotion.id"
            class="constraint-item constraint-item--compact"
          >
            <input
              type="checkbox"
              name="promotions"
              :value="promotion.id"
              :checked="selectedPromotions.has(promotion.id)"
              class="constraint-checkbox"
              @change="togglePromotion(promotion.id)"
            />
            <span class="constraint-name">{{ promotion.label }}</span>
          </label>
          <p v-if="selectedPromotions.size === 0" class="constraint-disabled-reason">
            Cochez au moins une promotion.
          </p>
        </fieldset>

        <p class="text-sm text-slate-600">
          Les contraintes obligatoires (indisponibilités, capacité et équipement des salles, salles
          imposées, volume horaire des enseignants, pas de samedi) sont toujours appliquées.
          Choisissez ci-dessous les préférences que le générateur doit chercher à respecter.
        </p>

        <!-- Quick actions -->
        <div class="flex gap-2 mb-4">
          <button type="button" class="quick-action-button" @click="selectAll">
            Tout sélectionner
          </button>
          <button type="button" class="quick-action-button" @click="deselectAll">
            Tout désélectionner
          </button>
        </div>

        <!-- Constraints list -->
        <div class="constraints-list">
          <div
            v-for="constraint in preferences"
            :key="constraint.id"
            class="constraint-item"
            :class="{ 'constraint-item--disabled': disabledReason(constraint.id) }"
          >
            <input
              :id="`${listId}-${constraint.id}`"
              type="checkbox"
              name="constraints"
              :value="constraint.id"
              :checked="selectedConstraints.has(constraint.id)"
              :disabled="Boolean(disabledReason(constraint.id))"
              class="constraint-checkbox"
              @change="toggleConstraint(constraint.id)"
            />
            <div class="constraint-content">
              <label :for="`${listId}-${constraint.id}`" class="block cursor-[inherit]">
                <span class="constraint-name block">
                  {{ constraint.name }}
                </span>
                <span class="constraint-description block">
                  {{ constraint.description }}
                </span>
                <span v-if="disabledReason(constraint.id)" class="constraint-disabled-reason block">
                  {{ disabledReason(constraint.id) }}
                </span>
              </label>
              <!-- Tolérance de trou pour groupes et enseignants -->
              <label
                v-if="constraint.id === AVOID_GROUP_GAPS"
                class="constraint-description flex items-center gap-2"
              >
                <span>Durée de trou tolérée (groupes et enseignants)</span>
                <select
                  v-model.number="maxToleratedGapMinutes"
                  name="max_tolerated_gap_minutes"
                  :disabled="!isGapPreferenceSelected"
                  class="px-2 py-1 border border-slate-300 rounded text-slate-800 bg-white disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option
                    v-for="opt in gapToleranceOptions"
                    :key="opt.value"
                    :value="opt.value"
                  >
                    {{ opt.label }}
                  </option>
                </select>
              </label>
              <!-- Heures de CM maximum par jour, réglées à chaque génération -->
              <label
                v-if="constraint.id === CM_DAILY_LIMIT"
                class="constraint-description flex items-center gap-2"
              >
                <span>Heures de CM maximum par jour</span>
                <input
                  v-model.number="cmMaxHours"
                  type="number"
                  name="cm_max_hours_per_day"
                  min="0.5"
                  max="11.5"
                  step="0.5"
                  :disabled="!selectedConstraints.has(CM_DAILY_LIMIT)"
                  class="w-20 px-2 py-1 border border-slate-300 rounded text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
                />
              </label>
              <div
                v-if="cmHoursInvalid && constraint.id === CM_DAILY_LIMIT"
                class="constraint-disabled-reason"
              >
                Un nombre d'heures par tranches de 30 min, entre 0,5 et 11,5.
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="mt-6 flex gap-3 justify-end border-t border-slate-200 pt-4">
        <button
          type="button"
          class="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition"
          @click="handleClose"
        >
          Annuler
        </button>
        <button
          type="submit"
          :disabled="selectedPromotions.size === 0 || cmHoursInvalid"
          class="px-4 py-2 text-sm font-semibold text-black bg-ffd8e4 border border-black rounded hover:enabled:bg-ffc4d6 disabled:opacity-50 disabled:cursor-not-allowed transition"
          style="background-color: #ffd8e4"
        >
          Générer
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
/* Constraints list */
.constraints-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  padding: 1rem;
  background: white;
}

.constraint-item {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.75rem;
  border-radius: 0.375rem;
  border: 1px solid transparent;
  transition: all 0.2s ease;
  cursor: pointer;
  background: white;
}

.constraint-item:hover {
  border-color: #e5e7eb;
  background: #f9fafb;
}

.constraint-checkbox {
  margin-top: 0.25rem;
  width: 1rem;
  height: 1rem;
  cursor: pointer;
  accent-color: black;
  flex-shrink: 0;
}

.constraint-item--compact {
  align-items: center;
  padding: 0.375rem 0.75rem;
}

.constraint-item--compact .constraint-checkbox {
  margin-top: 0;
}

.constraint-item--disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.constraint-item--disabled:hover {
  border-color: transparent;
  background: white;
}

.constraint-item--disabled .constraint-checkbox {
  cursor: not-allowed;
}

.constraint-disabled-reason {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: #b45309;
}

.constraint-content {
  flex: 1;
  min-width: 0;
}

.constraint-name {
  font-weight: 600;
  font-size: 0.875rem;
  color: #1f2937;
  line-height: 1.25rem;
}

.constraint-description {
  font-size: 0.75rem;
  color: #6b7280;
  margin-top: 0.25rem;
  line-height: 1rem;
}

/* Quick action buttons - matching export-button style */
.quick-action-button {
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
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.quick-action-button:hover {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
  transform: translateY(-1px);
}

.quick-action-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Smooth transitions for modal */
.animate-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
