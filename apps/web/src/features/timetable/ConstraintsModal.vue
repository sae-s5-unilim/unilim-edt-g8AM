<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { api } from '@/api/client';
import { heavyConstraintsWarning } from './generationConstraints';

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
  /**
   * Contraintes qui ne peuvent pas s'appliquer à cette génération, avec la raison affichée :
   * leur case est grisée et décochée.
   */
  disabledConstraints?: Record<string, string>;
}>();

const disabledReason = (constraintId: string): string | undefined =>
  props.disabledConstraints?.[constraintId];

const emit = defineEmits<{
  close: [];
  generate: [constraints: string[]];
}>();

const constraints = ref<Constraint[]>([]);
const selectedConstraints = ref<Set<string>>(new Set());
const loading = ref(false);

// Les contraintes obligatoires sont toujours appliquées : seules les préférences se choisissent.
const preferences = computed(() => constraints.value.filter((c) => c.preference));
const warning = computed(() => heavyConstraintsWarning(selectedConstraints.value));

const initialized = ref(false);

const loadConstraints = async () => {
  try {
    loading.value = true;
    const response = await api.get<Constraint[]>('/generation/constraints', {
      cache: false,
      forceRefresh: true,
    });
    constraints.value = response.data;

    // Initialize selectedConstraints on first load with the preferences that are enabled by default
    if (!initialized.value) {
      selectedConstraints.value = new Set(
        response.data
          .filter((c) => c.preference && c.enabled && !disabledReason(c.id))
          .map((c) => c.id),
      );
      initialized.value = true;
    } else {
      // Ensure any newly added preference that is enabled by default is also checked if not present
      for (const c of response.data) {
        if (c.preference && c.enabled && !disabledReason(c.id) && !selectedConstraints.value.has(c.id) && !constraints.value.some((old) => old.id === c.id)) {
          selectedConstraints.value.add(c.id);
        }
      }
    }
  } catch (error) {
    console.error('Erreur lors du chargement des contraintes:', error);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  void loadConstraints();
});

watch(
  () => props.show,
  (visible) => {
    if (visible) {
      void loadConstraints();
    }
  },
);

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
      if (!disabled?.[constraintId] && constraint?.enabled) {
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
  emit('generate', Array.from(selectedConstraints.value));
  emit('close');
};

const handleClose = () => {
  emit('close');
};

const selectAll = () => {
  selectedConstraints.value = new Set(
    preferences.value.filter((c) => !disabledReason(c.id)).map((c) => c.id),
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
            @click="toggleConstraint(constraint.id)"
          >
            <input
              type="checkbox"
              name="constraints"
              :value="constraint.id"
              :checked="selectedConstraints.has(constraint.id)"
              :disabled="Boolean(disabledReason(constraint.id))"
              class="constraint-checkbox"
              @click.stop="toggleConstraint(constraint.id)"
            />
            <div class="constraint-content">
              <div class="constraint-name">
                {{ constraint.name }}
              </div>
              <div class="constraint-description">
                {{ constraint.description }}
              </div>
              <div v-if="disabledReason(constraint.id)" class="constraint-disabled-reason">
                {{ disabledReason(constraint.id) }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Avertissement : sélection lourde pour le générateur -->
      <p
        v-if="warning"
        class="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        role="alert"
      >
        {{ warning }}
      </p>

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
