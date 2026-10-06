import { z } from 'zod';

/**
 * Format unique de toutes les erreurs renvoyées par l'API.
 * Le front n'a qu'une seule forme d'erreur à lire, quel que soit l'écran.
 */
export const apiErrorSchema = z.object({
  statusCode: z.number().int(),
  error: z.string(),
  message: z.string(),
  /** Détail par champ, présent seulement pour les erreurs de validation (400). */
  details: z
    .array(
      z.object({
        path: z.string(),
        message: z.string(),
      }),
    )
    .optional(),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
