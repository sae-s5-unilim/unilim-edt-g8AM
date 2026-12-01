import type { Generation } from '@unilim-edt/shared';

/**
 * Limite de résolution du solveur pour une promotion, en secondes (`max_time_in_seconds` de
 * `solver/orchestration/modele.py`). La construction du modèle n'y est pas comptée.
 */
export const SOLVER_TIME_LIMIT_SECONDS = 90;

export type PromoGenerationStatus =
  'PENDING' | 'RUNNING' | 'DONE' | 'FAILED' | 'CANCELLED' | 'TIMEOUT';

/** Avancement d'une promotion pendant une génération, tel que l'écran le suit. */
export interface PromoGenerationProgress {
  id: number;
  label: string;
  status: PromoGenerationStatus;
  /**
   * Heure du navigateur (ms) du premier relevé « en calcul ». Le temps qui court se compte
   * depuis elle, pour ne pas dépendre d'un écart d'horloge entre le serveur et le navigateur.
   */
  runningSince: number | null;
  /** Durée du calcul une fois la promotion traitée, en secondes. */
  durationSeconds: number | null;
}

/** Durée en minutes et secondes : 25 → « 0:25 », 102 → « 1:42 ». */
export function formatElapsed(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * Durée d'une demande terminée, d'après les heures du serveur. Sans heure de début (demande
 * jamais prise en charge), on retombe sur le premier relevé « en calcul » du navigateur.
 */
export function finishedDurationSeconds(
  generation: Pick<Generation, 'startedAt' | 'finishedAt'>,
  runningSince: number | null,
  now: number,
): number | null {
  if (generation.startedAt && generation.finishedAt) {
    const ms = Date.parse(generation.finishedAt) - Date.parse(generation.startedAt);
    if (Number.isFinite(ms)) return Math.max(0, ms / 1000);
  }
  return runningSince === null ? null : Math.max(0, (now - runningSince) / 1000);
}

/** Le temps affiché sous une promotion : « depuis 0:25 » en calcul, « en 0:42 » une fois prête. */
export function promoTimeLabel(promo: PromoGenerationProgress, now: number): string | null {
  if (promo.status === 'RUNNING' && promo.runningSince !== null) {
    return `depuis ${formatElapsed((now - promo.runningSince) / 1000)}`;
  }
  if (promo.status === 'DONE' && promo.durationSeconds !== null) {
    return `en ${formatElapsed(promo.durationSeconds)}`;
  }
  return null;
}

/**
 * La ligne sous les cartes, pour la promotion en calcul ; vide si aucune ne l'est. Le temps affiché
 * compte aussi la préparation des données, que la limite du solveur ne compte pas : il peut donc
 * dépasser cette limite, et le texte le dit.
 */
export function runningPromoLine(promos: readonly PromoGenerationProgress[], now: number): string {
  const running = promos.find((p) => p.status === 'RUNNING' && p.runningSince !== null);
  if (!running || running.runningSince === null) return '';
  const elapsed = formatElapsed((now - running.runningSince) / 1000);
  return `${running.label} en calcul depuis ${elapsed} · recherche limitée à ${formatElapsed(SOLVER_TIME_LIMIT_SECONDS)} par promotion, préparation des données en plus`;
}
