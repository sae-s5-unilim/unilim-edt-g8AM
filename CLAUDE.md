# unilim-edt — consignes communes à tous les Claude de l'équipe

Application de calendrier prévisionnel et de génération d'emplois du temps (IUT du Limousin,
département Informatique). Projet de SAE du groupe G8 : le code est relu et noté, chaque
changement doit pouvoir être expliqué par la personne qui travaille avec toi.

Stack : **NestJS + Prisma + PostgreSQL** (`apps/api`), **Vue 3** (`apps/web`), types Zod partagés
(`packages/shared`), **solveur Python OR-Tools** en worker (`solver/`). L'ancienne application
Laravel est dans `legacy/` : référence fonctionnelle en lecture seule, à supprimer une fois la
parité atteinte. La branche d'intégration est **`main`**.

## 1. À lire d'abord (obligatoire)

Toute l'équipe travaille avec Claude : pour que chaque Claude suive les mêmes règles et aille
chercher les mêmes informations aux mêmes endroits :

1. Ce fichier est chargé automatiquement. Il fait foi pour les règles de la section 2.
2. **Avant de lire ou de modifier du code d'un axe, lis le fichier de cet axe** (section 4).
   Chaque dossier d'application a aussi un `CLAUDE.md` court qui te renvoie au bon fichier.
3. Cherche d'abord dans ces fichiers, puis dans le code. Ne devine pas : une information
   introuvable se dit « non vérifié », elle ne s'invente pas.
4. L'état qui change vite (issues ouvertes, PR, avancement) n'est **pas** dans ces fichiers : il
   est sur GitHub (`gh issue list`, `gh pr list`). Les fichiers d'axe décrivent ce qui est stable :
   où est le code, les invariants, les pièges, les commandes.

## 2. Règles non négociables

- **Ne jamais committer, pousser, forcer, fusionner, fermer, ni commenter ou relire sur GitHub**
  sans que la personne l'ait demandé pour cette action précise. Une autorisation ne se généralise
  pas à l'action suivante. Prépare le texte (message de commit, description de PR) et la
  commande, ou demande le feu vert.
- **Jamais de `push --force`**, ni de commit direct sur `main`. Une branche = une intention = une PR.
- **Ne jamais lire, afficher, copier ni committer un fichier `.env`.** Travailler avec les noms de
  variables (`.env.example`), jamais avec les valeurs. Aucun secret, mot de passe réel ou jeton
  dans le dépôt, les commits, les PR ni ces fichiers.
- **Opérations destructrices : demander d'abord.** `prisma:reset`, `docker compose down -v`,
  suppression de données ou de branches : elles effacent la base locale ou du travail.
- **Rester dans le périmètre demandé.** Un défaut rencontré hors sujet se signale (ou fait l'objet
  d'une issue), il ne se corrige pas au passage. `legacy/` ne se modifie pas.
- **Ne pas inventer.** Toute affirmation sur le projet vient du code, de `gh` ou de ces fichiers.
- **Traces d'assistant dans les commits et les PR** (`Co-Authored-By`, mention « Generated with… ») :
  c'est la personne qui travaille avec toi qui décide. Sans consigne de sa part, n'en ajoute pas.
  Ne mets jamais un coéquipier en co-auteur sans qu'il ait réellement contribué.
- Réponses, commentaires de code, messages de commit et d'erreur : **en français**.
- **Espace de travail partagé** : si la personne édite dans le même dossier, relire
  `git branch --show-current` et `git status --short` juste avant chaque commit ; `git add <chemins>`
  et jamais `git add -A` ; vérifier `git show --stat` après.

## 3. Garder ces fichiers à jour (obligatoire)

Ces fichiers ne valent que s'ils sont justes. **Tout Claude qui change quelque chose met le
contexte à jour dans la même PR.** Avant de dire « terminé », réponds à ceci :

- Mon changement touche-t-il une **route**, un **schéma** (Prisma ou Zod), une **contrainte** du
  solveur, une **commande**, une **variable d'environnement**, un **invariant** ou une **règle** ?
  Si oui : modifier le fichier d'axe concerné (et `docs/api.md` pour une route).
- Ai-je constaté qu'une information de ces fichiers est **fausse ou périmée** ? La corriger, même
  si ce n'est pas ma tâche ; si je ne suis pas sûr, l'écrire dans la PR et le dire à la personne.
- Mettre à jour la ligne « Dernière vérification » du fichier relu ou corrigé (date et commit).
- Ne pas y mettre d'état volatile (numéros d'issues ouvertes, pourcentages de couverture, liste de
  PR) : renvoyer vers GitHub.
- Dans la description de la PR, dire « Contexte mis à jour : oui / non / sans objet ».

Si le fichier n'existe pas pour ton sujet, crée-le dans `docs/axes/` et ajoute-le à l'index.

## 4. Index des axes

| Axe                          | Fichier à lire                        | Code concerné                                          |
| ---------------------------- | ------------------------------------- | ------------------------------------------------------ |
| Données (Prisma, seed)       | `docs/axes/donnees.md`                | `apps/api/prisma/`                                     |
| Auth et utilisateurs, mails  | `docs/axes/auth-utilisateurs.md`      | `apps/api/src/modules/{auth,users,mail}`               |
| Référentiels                 | `docs/axes/referentiels.md`           | modules `years groups rooms teachers teachings`        |
| Calendrier prévisionnel, EDT | `docs/axes/calendrier-edt.md`         | modules `calendar timetable stats`                     |
| Solveur                      | `docs/axes/solveur.md`                | `solver/`, module `generations`                        |
| Front                        | `docs/axes/front.md`                  | `apps/web/`                                            |
| Qualité, CI, déploiement     | `docs/axes/qualite-ci-deploiement.md` | `.github/`, `deploy/`, `docker-compose*.yml`, `infra/` |
| Git, PR, relectures          | `docs/axes/git-et-pr.md`              | tout le dépôt                                          |

Carte des routes de l'API, à tenir à jour : `docs/api.md`.

## 5. Structure

- `apps/api` : API NestJS. Un module par domaine dans `src/modules/`, client Prisma généré dans
  `src/generated/` (non versionné).
- `apps/web` : front Vue 3 repris de `legacy/`. Appels à l'API uniquement via `src/services`.
- `packages/shared` : schémas Zod et types partagés entre le front et l'API.
- `solver/` : worker Python OR-Tools, lit ses tâches en base. `legacy/` : lecture seule.

## 6. Commandes

- `pnpm install` puis `pnpm --filter @unilim-edt/shared build` et
  `pnpm --filter @unilim-edt/api prisma:generate` après un changement de schéma
- `pnpm db:up` : PostgreSQL en local (Docker) · `pnpm dev` : API, front et solveur
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm format`
- `pnpm typecheck:web` : types du front, qui a encore des erreurs héritées connues

Avant de proposer un changement comme terminé : `pnpm format:check && pnpm lint && pnpm typecheck
&& pnpm test` doivent passer. Pour du front, **lancer l'application et regarder le comportement** ;
sinon dire précisément dans la PR ce qui n'a pas pu l'être.

## 7. Règles de code

- TypeScript strict, **`any` interdit** : `unknown` puis validation Zod.
- Toute entrée de l'API passe par `ZodValidationPipe` avec un schéma, placé dans `packages/shared`
  s'il sert aussi au front.
- Routes **fermées par défaut** (`AuthGuard` global). `@Public()` seulement avec une raison.
- Erreurs : lever les exceptions NestJS (`NotFoundException`…) avec un message en français ; le
  filtre global produit le format `ApiError`. Pas de `try/catch` qui renvoie une réponse à la main.
- Chaque module livré avec ses tests (unitaires `src/**/*.spec.ts`, bout en bout
  `test/*.e2e-spec.ts`).
- Dépendances : versions stables uniquement (pas de rc, beta, next), figées à la version exacte.
  Une montée de version se fait dans une PR dédiée.
- Une route déclarée mais pas encore écrite appelle `toImplement('<axe>')` et répond 501. Ne pas
  changer son adresse ni son rôle sans en parler.

## 8. Git (résumé, détail dans `docs/axes/git-et-pr.md`)

- Une branche par tâche, partie de `main` à jour, fusionnée par PR relue (squash).
- Messages de commit et titres de PR en français : `type(portée): description` (`feat`, `fix`,
  `chore`, `refactor`, `test`, `docs`, `perf` ; portées `api`, `web`, `shared`, `solver`, `ci`,
  `infra`).
- Avant d'ouvrir une PR : `git fetch`, vérifier les recoupements avec les PR ouvertes ou récemment
  fusionnées, faire tourner ce que fait la CI, et dire honnêtement ce qui n'est pas vérifié.
