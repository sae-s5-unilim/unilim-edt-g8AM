# apps/api — API NestJS

Règles communes : `CLAUDE.md` à la racine (obligatoire, y compris la section 3 : tenir le contexte à jour).

Avant de modifier un module de `src/modules/`, lire le fichier d'axe correspondant :

| Module                                                         | À lire                           |
| -------------------------------------------------------------- | -------------------------------- |
| `auth`, `users`, `mail`                                        | `docs/axes/auth-utilisateurs.md` |
| `years`, `groups`, `rooms`, `teachers`, `teachings`, `display` | `docs/axes/referentiels.md`      |
| `calendar`, `timetable`, `stats`                               | `docs/axes/calendrier-edt.md`    |
| `generations`                                                  | `docs/axes/solveur.md`           |
| `prisma/` (schéma, migrations, seed)                           | `docs/axes/donnees.md`           |

Rappels propres à cet espace :

- Toute entrée passe par `ZodValidationPipe` avec un schéma (dans `packages/shared` s'il sert au front).
- Routes fermées par défaut ; erreurs = exceptions NestJS avec un message en français.
- Une route qui change d'état (adresse, rôle, 501 → fait) met à jour `docs/api.md` dans la même PR.
- Chaque module livré avec ses tests (`src/**/*.spec.ts`, `test/*.e2e-spec.ts`). Ces tests tournent sur
  la vraie base locale : jamais de `prisma:reset` sans l'accord de la personne.
- Après un changement de schéma Prisma : `prisma:generate`, et répercuter dans `packages/shared`,
  `apps/web/src/services/adapters.ts` et `solver/repository.py` si les données y sont lues.
