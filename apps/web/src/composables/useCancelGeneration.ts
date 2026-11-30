import { ref } from 'vue';
import { errorMessage } from '@/api/client';
import { cancelGenerationBatch } from '@/services/timetableService';

/**
 * Annuler une génération en cours : l'écran demande confirmation (`CancelGenerationPopup`), puis
 * annule le ou les lancements visés. L'API arrête le solveur et remet l'emploi du temps comme avant.
 */
export function useCancelGeneration() {
  /** Lancements dont l'annulation attend confirmation ; `null` quand rien n'est demandé. */
  const toConfirm = ref<string[] | null>(null);
  const cancelling = ref(false);
  const error = ref<string | null>(null);

  const ask = (batchIds: string[]) => {
    if (batchIds.length === 0) return;
    error.value = null;
    toConfirm.value = batchIds;
  };

  const dismiss = () => {
    toConfirm.value = null;
  };

  /** Renvoie `true` si tout a été annulé ; sinon `error` dit pourquoi (déjà terminée, par exemple). */
  async function confirm(): Promise<boolean> {
    const batchIds = toConfirm.value;
    toConfirm.value = null;
    if (!batchIds) return false;
    cancelling.value = true;
    try {
      for (const batchId of batchIds) await cancelGenerationBatch(batchId);
      return true;
    } catch (cause) {
      error.value = errorMessage(cause);
      return false;
    } finally {
      cancelling.value = false;
    }
  }

  return { toConfirm, cancelling, error, ask, confirm, dismiss };
}
