<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue';
import type { ServiceAdjustment, TeacherCategoryRef } from '@unilim-edt/shared';
import Icon from '@/ui/Icon.vue';
import { errorMessage } from '@/api/client';
import { useServiceAdjustmentService } from '@/services/serviceAdjustmentService';
import {
  activeAdjustments,
  adjustmentMeta,
  deletedAdjustments,
  dueSummary,
  parseAdjustmentForm,
  signedHours,
} from '@/features/teachers/serviceAdjustments';

/**
 * Heures dues d'un enseignant pour son année : celles de sa catégorie, plus les ajustements
 * (heures ajoutées ou retirées, chacune avec sa raison). Un ajustement s'enregistre tout de suite,
 * sans attendre « Sauvegarder » ; sa suppression demande aussi une raison et garde sa trace.
 */
const props = defineProps<{
  teacherId: number;
  /** Catégorie choisie dans la fenêtre, même avant d'être sauvegardée. */
  category: Pick<TeacherCategoryRef, 'name' | 'dueHours'> | null;
}>();

const service = useServiceAdjustmentService();
const hoursId = useId();
const commentId = useId();

const adjustments = ref<ServiceAdjustment[]>([]);
const loading = ref(true);
const loadError = ref<string | null>(null);

const sign = ref<1 | -1>(1);
const hours = ref('');
const comment = ref('');
const formError = ref<string | null>(null);
const saving = ref(false);

const deletingId = ref<number | null>(null);
const deletionComment = ref('');
const deletionError = ref<string | null>(null);

const active = computed(() => activeAdjustments(adjustments.value));
const deleted = computed(() => deletedAdjustments(adjustments.value));
const summary = computed(() => dueSummary(props.category, adjustments.value));

const load = async (): Promise<void> => {
  loading.value = true;
  loadError.value = null;
  try {
    adjustments.value = await service.getAdjustments(props.teacherId);
  } catch (error) {
    loadError.value = errorMessage(error);
  } finally {
    loading.value = false;
  }
};

onMounted(load);
watch(() => props.teacherId, load);

const save = async (): Promise<void> => {
  formError.value = null;
  const parsed = parseAdjustmentForm(sign.value, hours.value, comment.value);
  if (!parsed.ok) {
    formError.value = parsed.error;
    return;
  }
  saving.value = true;
  try {
    adjustments.value = [
      ...adjustments.value,
      await service.addAdjustment(props.teacherId, parsed.value),
    ];
    hours.value = '';
    comment.value = '';
  } catch (error) {
    formError.value = errorMessage(error);
  } finally {
    saving.value = false;
  }
};

const startDeletion = (id: number): void => {
  deletingId.value = id;
  deletionComment.value = '';
  deletionError.value = null;
};

const confirmDeletion = async (): Promise<void> => {
  if (deletingId.value === null) return;
  if (deletionComment.value.trim() === '') {
    deletionError.value = 'Indiquez la raison de la suppression.';
    return;
  }
  try {
    const removed = await service.deleteAdjustment(deletingId.value, deletionComment.value);
    adjustments.value = adjustments.value.map((a) => (a.id === removed.id ? removed : a));
    deletingId.value = null;
  } catch (error) {
    deletionError.value = errorMessage(error);
  }
};
</script>

<template>
  <section class="flex flex-col gap-3" aria-labelledby="heures-dues-titre">
    <h3 id="heures-dues-titre" class="text-lg font-bold text-ink">Heures dues de l'année</h3>
    <p class="rounded-ctl bg-slate-100 px-3.5 py-2.5 text-sm text-ink tabular-nums">
      {{ summary }}
    </p>

    <p v-if="loading" class="text-sm text-ink-muted">Chargement des ajustements…</p>
    <p v-else-if="loadError" class="banner-error flex flex-wrap items-center gap-3">
      {{ loadError }}
      <button type="button" class="btn btn-sm" @click="load">Réessayer</button>
    </p>
    <template v-else>
      <p v-if="active.length === 0" class="text-sm text-ink-muted">Aucun ajustement cette année.</p>
      <ul v-else class="flex flex-col gap-2">
        <li
          v-for="adjustment in active"
          :key="adjustment.id"
          class="flex flex-col gap-2 rounded-ctl border border-slate-200 bg-white px-3 py-2.5"
        >
          <div class="flex items-start gap-3">
            <span
              :class="[
                'w-16 shrink-0 font-bold tabular-nums',
                adjustment.hours > 0 ? 'text-emerald-700' : 'text-danger',
              ]"
            >
              {{ signedHours(adjustment.hours) }}
            </span>
            <span class="min-w-0 flex-1 text-sm text-ink">
              {{ adjustment.comment }}
              <span class="block text-xs text-ink-muted">
                {{ adjustmentMeta(adjustment.author, adjustment.createdAt) }}
              </span>
            </span>
            <button
              type="button"
              class="btn btn-icon btn-sm"
              :aria-label="`Supprimer l'ajustement ${signedHours(adjustment.hours)}`"
              title="Supprimer cet ajustement"
              @click="startDeletion(adjustment.id)"
            >
              <Icon name="Trash2" :size="16" color="currentColor" />
            </button>
          </div>
          <div
            v-if="deletingId === adjustment.id"
            class="flex flex-col gap-2 border-t border-slate-200 pt-2"
          >
            <label :for="`${commentId}-suppression`" class="text-xs font-semibold text-ink-muted">
              Raison de la suppression (obligatoire)
            </label>
            <textarea
              :id="`${commentId}-suppression`"
              v-model="deletionComment"
              rows="2"
              class="rounded-ctl border border-slate-300 px-3 py-2 text-sm"
            ></textarea>
            <p v-if="deletionError" class="text-xs text-danger" role="alert">{{ deletionError }}</p>
            <div class="flex justify-end gap-2">
              <button type="button" class="btn btn-sm" @click="deletingId = null">Annuler</button>
              <button type="button" class="btn btn-sm btn-danger" @click="confirmDeletion">
                Supprimer l'ajustement
              </button>
            </div>
          </div>
        </li>
      </ul>

      <details v-if="deleted.length" class="text-sm">
        <summary class="cursor-pointer text-ink-muted">
          Ajustements supprimés ({{ deleted.length }})
        </summary>
        <ul class="mt-2 flex flex-col gap-1.5">
          <li v-for="adjustment in deleted" :key="adjustment.id" class="text-ink-muted">
            <span class="line-through tabular-nums">{{ signedHours(adjustment.hours) }}</span>
            — {{ adjustment.comment }}
            <span class="block text-xs">
              Supprimé par {{ adjustment.deletedBy ?? 'un compte supprimé' }} le
              {{ new Date(adjustment.deletedAt ?? '').toLocaleDateString('fr-FR') }} :
              {{ adjustment.deletionComment }}
            </span>
          </li>
        </ul>
      </details>

      <form
        class="flex flex-col gap-3 rounded-card border border-slate-200 bg-slate-50 p-3.5"
        novalidate
        @submit.prevent="save"
      >
        <div class="flex rounded-ctl border border-slate-300 bg-white self-start overflow-hidden">
          <button
            type="button"
            :aria-pressed="sign === 1"
            :class="[
              'px-3 py-1.5 text-sm font-semibold',
              sign === 1 ? 'bg-brand text-brand-ink' : 'text-ink',
            ]"
            @click="sign = 1"
          >
            Ajouter des heures
          </button>
          <button
            type="button"
            :aria-pressed="sign === -1"
            :class="[
              'border-l border-slate-300 px-3 py-1.5 text-sm font-semibold',
              sign === -1 ? 'bg-brand text-brand-ink' : 'text-ink',
            ]"
            @click="sign = -1"
          >
            Retirer des heures
          </button>
        </div>
        <div class="grid gap-3 sm:grid-cols-[8rem_1fr]">
          <label :for="hoursId" class="flex flex-col gap-1 text-xs font-semibold text-ink-muted">
            Heures
            <input
              :id="hoursId"
              v-model="hours"
              type="text"
              inputmode="decimal"
              placeholder="ex : 32"
              class="rounded-ctl border border-slate-300 bg-white px-3 py-2 text-sm text-ink"
            />
          </label>
          <label :for="commentId" class="flex flex-col gap-1 text-xs font-semibold text-ink-muted">
            Commentaire (obligatoire)
            <textarea
              :id="commentId"
              v-model="comment"
              rows="2"
              placeholder="ex : décharge pour la direction des études"
              class="rounded-ctl border border-slate-300 bg-white px-3 py-2 text-sm text-ink"
            ></textarea>
          </label>
        </div>
        <p v-if="formError" class="text-xs text-danger" role="alert">{{ formError }}</p>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs text-ink-muted"
            >Enregistré tout de suite, sans attendre « Sauvegarder ».</span
          >
          <button type="submit" class="btn btn-sm btn-primary" :disabled="saving">
            Enregistrer l'ajustement
          </button>
        </div>
      </form>
    </template>
  </section>
</template>
