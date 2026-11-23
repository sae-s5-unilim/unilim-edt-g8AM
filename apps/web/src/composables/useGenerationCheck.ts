import { ref } from 'vue';
import type { GenerationCheck } from '@unilim-edt/shared';
import { getGenerationCheck } from '@/services/timetableService';

/**
 * Vérifie, avant de lancer une génération, les semaines précédentes (#428) : cours du prévisionnel
 * sans cours placé ni reporté, groupes qui n'ont pas le même volume horaire. S'il y a un écart, la
 * fenêtre `GenerationCheckPopup` affiche `check` et l'utilisateur choisit de générer quand même ou
 * d'annuler. Sans écart, rien ne s'affiche.
 *
 * La vérification n'est qu'un avertissement : si elle échoue (réseau, droits), la génération n'est
 * pas empêchée pour autant.
 */
export function useGenerationCheck() {
  /** Résultat à confirmer ; `null` quand aucune confirmation n'est en cours. */
  const check = ref<GenerationCheck | null>(null);
  let answer: ((confirmed: boolean) => void) | null = null;

  const reply = (confirmed: boolean) => {
    check.value = null;
    answer?.(confirmed);
    answer = null;
  };

  /** Renvoie `true` si la génération peut partir : aucun écart, ou l'utilisateur confirme. */
  async function confirmBeforeGenerating(weekId: number, promotionIds: number[]): Promise<boolean> {
    let result: GenerationCheck;
    try {
      result = await getGenerationCheck(weekId, promotionIds);
    } catch (error) {
      console.error('Vérification avant génération impossible :', error);
      return true;
    }
    if (!result.hasIssues) return true;

    check.value = result;
    return new Promise((resolve) => {
      answer = resolve;
    });
  }

  return {
    check,
    confirmBeforeGenerating,
    confirm: () => reply(true),
    cancel: () => reply(false),
  };
}
