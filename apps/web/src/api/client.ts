import { PLACEMENT_CONFIRMATION_MESSAGE, apiErrorSchema } from '@unilim-edt/shared';
import axios, { isAxiosError } from 'axios';

import { apiCache, createCacheAdapter } from './cache';

const defaultAdapter = axios.getAdapter(axios.defaults.adapter);

/**
 * Client HTTP unique du front avec cache intelligent et déduplication des requêtes.
 * En développement, Vite transmet `/api` à l'API NestJS (voir vite.config.ts).
 */
export const api = axios.create({
  baseURL: '/api',
  adapter: createCacheAdapter(defaultAdapter),
  /**
   * Un paramètre à plusieurs valeurs s'écrit en répétant la clé : `?weekIds=1&weekIds=2`, comme
   * le contrat partagé le décrit. Par défaut axios ajoute des crochets (`?weekIds[]=1`), que
   * l'API ne sait pas relire : la requête repartait alors en 400 (#104).
   */
  paramsSerializer: { indexes: null },
});

export { apiCache };

const DEFAULT_MESSAGE = 'Une erreur inattendue est survenue.';

/**
 * Message à afficher pour une erreur d'appel à l'API. L'API renvoie toujours le même format
 * (`ApiError`) : pas besoin de deviner où se trouve le message.
 */
export function errorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const parsed = apiErrorSchema.safeParse(error.response?.data);
    if (parsed.success) {
      const details = parsed.data.details?.map((d) => `${d.path} : ${d.message}`).join(', ');
      return details ? `${parsed.data.message} (${details})` : parsed.data.message;
    }
  }
  return DEFAULT_MESSAGE;
}

/** Raisons détaillées d'une erreur de l'API (une par ligne), vide s'il n'y en a pas. */
export function errorDetails(error: unknown): string[] {
  if (isAxiosError(error)) {
    const parsed = apiErrorSchema.safeParse(error.response?.data);
    if (parsed.success) {
      return parsed.data.details?.map((detail) => detail.message) ?? [];
    }
  }
  return [];
}

/**
 * Raisons d'un placement que l'API accepte seulement après confirmation (409 « Placement à
 * confirmer », par exemple un enseignant indisponible). `null` pour toute autre erreur.
 */
export function placementReasonsToConfirm(error: unknown): string[] | null {
  if (!isAxiosError(error) || error.response?.status !== 409) return null;
  const parsed = apiErrorSchema.safeParse(error.response.data);
  if (!parsed.success || parsed.data.message !== PLACEMENT_CONFIRMATION_MESSAGE) return null;
  return parsed.data.details?.map((detail) => detail.message) ?? [];
}

/**
 * Promesse rejetée avec le message lisible. On rejette une `Error` et non une chaîne : une
 * chaîne perd la pile d'origine et n'est pas reconnue comme une erreur par les outils.
 * `useErrorMessage().setError` lit `error.message`, les appelants ne changent pas.
 */
export function rejectWithMessage(error: unknown): Promise<never> {
  return Promise.reject(new Error(errorMessage(error), { cause: error }));
}
