import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /**
     * Clé qui signe les cookies de session. La changer déconnecte tout le monde.
     * En produire une : `openssl rand -base64 48`.
     */
    SESSION_SECRET: z.string().min(32),
    /**
     * Raccourci de développement : l'utilisateur désigné est considéré comme connecté tant
     * qu'aucune session n'existe. Refusé en production.
     */
    // Une valeur vide dans le .env vaut « pas de raccourci », comme si la ligne était absente.
    DEV_USER: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional(),
    ),
    /**
     * Serveur d'envoi des mails. Absent — ou vide — vaut « pas de serveur » : les mails sont
     * alors écrits dans les logs au lieu d'être envoyés. C'est ce qui permet aux tests et à
     * l'intégration continue de tourner sans SMTP, et ça évite qu'une installation sans
     * serveur de mail empêche de créer des comptes.
     *
     * En développement, Mailpit les capte tous : `docker compose up -d mailpit`, puis
     * http://127.0.0.1:8025.
     */
    SMTP_HOST: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional(),
    ),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
    /** Adresse affichée comme expéditeur. */
    MAIL_FROM: z.email().default('calendrier-previsionnel@unilim.fr'),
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
