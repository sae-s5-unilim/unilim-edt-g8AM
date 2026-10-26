# packages/shared — schémas Zod et types partagés

Règles communes : `CLAUDE.md` à la racine (obligatoire, y compris la section 3 : tenir le contexte à jour).

Ce paquet est le contrat entre l'API et le front. Avant de le modifier, lire le fichier d'axe du
domaine concerné (`docs/axes/`) :

| Fichier                                                 | Axe                                     |
| ------------------------------------------------------- | --------------------------------------- |
| `auth.ts`                                               | `docs/axes/auth-utilisateurs.md`        |
| `referentials.ts`                                       | `docs/axes/referentiels.md`             |
| `calendar.ts`, `timetable.ts`, `stats.ts`, `service.ts` | `docs/axes/calendrier-edt.md`           |
| `generation.ts`                                         | `docs/axes/solveur.md`                  |
| `errors.ts`, `common.ts`                                | toute l'application (format `ApiError`) |

Rappels propres à cet espace :

- Après toute modification : `pnpm --filter @unilim-edt/shared build` (l'API et le front lisent le
  paquet compilé).
- Un schéma modifié se répercute dans l'API (contrôleur, service), dans
  `apps/web/src/services/adapters.ts` et, pour la génération, dans `solver/`.
- Pas de `any` : `unknown` puis validation Zod.
