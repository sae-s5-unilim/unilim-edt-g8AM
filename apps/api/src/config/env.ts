import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /**
     * Authentification bouchonnée : identifiant de l'utilisateur considéré comme connecté
     * (ex. « admin »). Remplacée par la vraie connexion dans l'axe « Auth et utilisateurs ».
     */
    DEV_USER: z.string().min(1).optional(),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.DEV_USER === undefined, {
    path: ['DEV_USER'],
    message: 'interdit en production (authentification bouchonnée)',
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Lit et valide les variables d'environnement.
 * Une variable manquante ou invalide arrête le démarrage avec un message explicite,
 * plutôt qu'une erreur obscure plus tard.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')} : ${issue.message}`)
      .join('\n');
    throw new Error(`Configuration invalide, vérifiez le fichier .env :\n${problems}`);
  }
  return result.data;
}
