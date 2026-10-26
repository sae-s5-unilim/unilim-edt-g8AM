import { ref } from 'vue';
import { placementReasonsToConfirm } from '@/api/client';

/**
 * Enregistre un placement en demandant confirmation quand l'API l'exige (un enseignant
 * indisponible, par exemple) : la fenêtre `ConfirmViolationsPopup` affiche `reasons`, et
 * l'enregistrement repart avec `force` seulement si l'utilisateur confirme.
 */
export function useConfirmPlacement() {
  /** Raisons à confirmer ; `null` quand aucune confirmation n'est en cours. */
  const reasons = ref<string[] | null>(null);
  let answer: ((confirmed: boolean) => void) | null = null;

  const ask = (toConfirm: string[]): Promise<boolean> => {
    reasons.value = toConfirm;
    return new Promise((resolve) => {
      answer = resolve;
    });
  };

  const reply = (confirmed: boolean) => {
    reasons.value = null;
    answer?.(confirmed);
    answer = null;
  };

  /**
   * Appelle `save(false)`, puis `save(true)` si l'API demande confirmation et que l'utilisateur
   * l'accepte. Renvoie `false` si l'utilisateur renonce ; toute autre erreur est relancée.
   */
  async function saveWithConfirmation(
    save: (force: boolean) => Promise<unknown>,
  ): Promise<boolean> {
    try {
      await save(false);
      return true;
    } catch (error) {
      const toConfirm = placementReasonsToConfirm(error);
      if (toConfirm === null) throw error;
      if (!(await ask(toConfirm))) return false;
      await save(true);
      return true;
    }
  }

  return {
    reasons,
    confirm: () => reply(true),
    cancel: () => reply(false),
    saveWithConfirmation,
  };
}
