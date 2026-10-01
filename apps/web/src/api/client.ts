import { apiErrorSchema } from '@unilim-edt/shared';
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

/** Promesse rejetée avec le message lisible, pour les services qui renvoient une chaîne. */
export function rejectWithMessage(error: unknown): Promise<never> {
  return Promise.reject(errorMessage(error));
}
