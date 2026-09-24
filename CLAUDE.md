# unilim-edt — consignes pour Claude Code

Application de calendrier prévisionnel et de génération d'emplois du temps (IUT du Limousin,
département Informatique). Projet de SAE du groupe G8 : le code est relu et noté, chaque
changement doit pouvoir être expliqué par le groupe.

## Contexte : pivot de stack en cours

L'ancienne application (Laravel + Inertia + Vue + MariaDB + solveur Flask) est dans `legacy/`.
Elle est réécrite sur : **NestJS + Prisma + PostgreSQL** (API), **Vue 3** (front conservé),
**solveur Python OR-Tools** transformé en worker qui lit ses tâches en base.

`legacy/` sert de référence fonctionnelle : on le lit pour comprendre une règle métier, on ne
le modifie pas. Il sera supprimé une fois la parité atteinte.

Axes de travail du pivot : fondations, modèle de données, auth et utilisateurs, référentiels,
calendrier et EDT, solveur, front.

## Structure

- `apps/api` : API NestJS. Un module par domaine dans `src/modules/`, client Prisma généré dans
  `src/generated/` (non versionné).
- `apps/web` : front Vue 3 repris de `legacy/`. Appels à l'API uniquement via `src/services`
  (client `src/api/client.ts`) ; `services/adapters.ts` traduit la nouvelle API vers les types
  historiques du front, en attendant que les composants utilisent les types partagés.
- `docs/api.md` : carte de l'API, à tenir à jour quand une route change d'état.
- `packages/shared` : schémas Zod et types partagés entre le front et l'API.
- `legacy/` : ancienne application, lecture seule.

## Base de données

- Schéma : `apps/api/prisma/schema.prisma`. Modèles et champs en anglais, tables et colonnes en
  snake_case (`@map`).
- Heures de début et de fin : type `time` (`startTime`, lu `08:30`). Prisma les manipule comme
  une date du 1er janvier 1970 en UTC : `new Date('1970-01-01T08:30:00.000Z')`.
- Durées en **minutes** (entiers) : `durationMinutes: 90` = 1 h 30. Les volumes horaires des
  enseignements restent en heures (`cmHoursInitial: 15`).
- Disponibilités : les tables `*_availabilities` gardent la saisie telle quelle (`kind` =
  `UNAVAILABLE` ou `AVAILABLE`) ; les heures d'indisponibilité effectives se calculent à partir
  de ces règles et ne sont jamais écrites en base.
- Aucune contrainte de double réservation : un enseignant ou une salle peut porter deux cours au
  même moment (le même cours pour deux groupes, par exemple).
- Suppression : `NoAction` = refusée si l'élément est utilisé ; `Cascade` = éléments rattachés.
- Les contraintes CHECK s'écrivent à la main dans le SQL de la migration
  (`prisma migrate dev --create-only`) et sont rappelées en commentaire sur le modèle.
- Le calendrier prévisionnel (`Slot`) est la base de la génération : un créneau vise exactement
  une promotion, un groupe ou un sous-groupe.
- Jeu de démo : `apps/api/prisma/seed` (voir son README). Ne jamais lancer `prisma:reset` sans
  l'accord de la personne : il efface la base locale.

## Commandes

- `pnpm install` puis `pnpm --filter @unilim-edt/shared build` et
  `pnpm --filter @unilim-edt/api prisma:generate` après un changement de schéma
- `pnpm db:up` : PostgreSQL en local (Docker)
- `pnpm dev` : API et front ensemble (<http://localhost:5173>)
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm format`
- `pnpm typecheck:web` : types du front, qui a encore des erreurs héritées connues

Avant de proposer un changement comme terminé : `pnpm format:check && pnpm lint && pnpm
typecheck && pnpm test` doivent passer.

## Routes « 501 » et authentification bouchonnée

- Une route déclarée mais pas encore écrite appelle `toImplement('<axe>')` et répond 501.
  L'implémenter : schéma dans `packages/shared`, logique dans le service du module, tests, puis
  mise à jour de `docs/api.md`. Ne pas changer son adresse ni son rôle sans en parler.
- L'utilisateur connecté vient de `DEV_USER` (`AuthGuard.resolveUser`). L'axe Auth remplacera
  seulement cette méthode ; `@Public()`, `@Roles()` et `@Me()` restent les mêmes.

## Règles

- TypeScript strict, **`any` interdit** : `unknown` puis validation Zod.
- Toute entrée de l'API passe par `ZodValidationPipe` avec un schéma, placé dans
  `packages/shared` s'il sert aussi au front.
- Routes **fermées par défaut** (`AuthGuard` global). `@Public()` seulement avec une raison.
- Erreurs : lever les exceptions NestJS (`NotFoundException`…) avec un message en français ;
  le filtre global produit le format `ApiError`. Pas de `try/catch` qui renvoie une réponse à
  la main.
- Chaque module livré avec ses tests (unitaires dans `src/**/*.spec.ts`, bout en bout dans
  `test/*.e2e-spec.ts`).
- Dépendances : versions stables uniquement (pas de rc, beta, next), figées à la version exacte.
  Une montée de version se fait dans une PR dédiée.
- Ne jamais lire, afficher ni committer un fichier `.env`.

## Git

- Branche d'intégration du pivot : `pivot`. Une branche par tâche, fusionnée par PR relue.
- Messages de commit en français : `type(portée): description` (`feat`, `fix`, `chore`,
  `refactor`, `test`, `docs` ; portées `api`, `web`, `shared`, `solver`, `ci`, `infra`).
- Ne pas committer ni pousser sans validation explicite de la personne qui travaille avec toi.
- Réponses et commentaires en français.
