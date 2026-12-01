import type { Generation } from '@unilim-edt/shared';

/**
 * Une génération de la semaine tourne-t-elle sur le serveur ? Seul `RUNNING` compte : une demande
 * `PENDING` peut attendre sans fin si le solveur ne tourne pas, et l'API la remplace à la demande
 * suivante. La compter bloquerait les boutons pour rien.
 */
export function hasRunningGeneration(generations: readonly Pick<Generation, 'status'>[]): boolean {
  return generations.some((generation) => generation.status === 'RUNNING');
}

export interface GenerationActivity {
  /** La personne peut lancer une génération (ni lecteur ni responsable). */
  canGenerate: boolean;
  /** Génération ou régénération lancée depuis cette page, encore suivie. */
  followingLocally: boolean;
  /** Génération en cours sur le serveur pour la semaine affichée. */
  runningOnServer: boolean;
}

/**
 * Faut-il bloquer les boutons de génération et prévenir avant de quitter la page ? Jamais pour
 * qui ne peut pas générer : ces boutons ne lui sont pas montrés.
 */
export function isGenerationBusy(activity: GenerationActivity): boolean {
  return activity.canGenerate && (activity.followingLocally || activity.runningOnServer);
}

/**
 * Lancements qu'on peut annuler après coup (page rechargée, ou génération lancée par quelqu'un
 * d'autre) : ceux dont une demande tourne sur le serveur.
 */
export function runningBatchIds(
  generations: readonly Pick<Generation, 'status' | 'batchId'>[],
): string[] {
  const ids = generations.flatMap((generation) =>
    generation.status === 'RUNNING' && generation.batchId ? [generation.batchId] : [],
  );
  return [...new Set(ids)];
}
