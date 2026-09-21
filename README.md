# unilim-edt

Calendrier prévisionnel et génération des emplois du temps du département Informatique de
l'IUT du Limousin. Projet repris et réécrit par le groupe G8 (SAE S5A.01).

> **Pivot en cours.** L'application est en cours de réécriture sur une nouvelle stack.
> L'ancienne application Laravel reste disponible dans [`legacy/`](legacy/README.md) jusqu'à
> ce que la nouvelle version couvre toutes ses fonctionnalités.

## Stack

| Partie          | Technologie                              | Dossier           |
| --------------- | ---------------------------------------- | ----------------- |
| API             | NestJS (TypeScript), Prisma              | `apps/api`        |
| Base de données | PostgreSQL                               | —                 |
| Front           | Vue 3 (TypeScript) — _migration à venir_ | `apps/web`        |
| Types partagés  | Schémas Zod communs au front et à l'API  | `packages/shared` |
| Solveur         | Python + OR-Tools — _migration à venir_  | `solver`          |

## Prérequis

- Node.js 24 (voir `.nvmrc`)
- pnpm, activé une fois avec `corepack enable`
- Docker Desktop

## Démarrer

```bash
corepack enable
pnpm install
cp .env.example .env
```

Dans `.env`, choisir un mot de passe pour `POSTGRES_PASSWORD` et le reporter dans
`DATABASE_URL`. Puis :

```bash
pnpm db:up
pnpm --filter @unilim-edt/shared build
pnpm --filter @unilim-edt/api prisma:generate
pnpm dev:api
```

L'API répond sur <http://localhost:3000/api/health>.

Pour tout lancer en conteneurs (base et API) : `docker compose up --build`.

## Commandes utiles

| Commande         | Effet                                                    |
| ---------------- | -------------------------------------------------------- |
| `pnpm dev:api`   | API en mode développement, rechargée à chaque sauvegarde |
| `pnpm db:up`     | Démarre PostgreSQL seul                                  |
| `pnpm lint`      | Vérifie le code (ESLint)                                 |
| `pnpm typecheck` | Vérifie les types dans tous les paquets                  |
| `pnpm test`      | Lance tous les tests (la base doit être démarrée)        |
| `pnpm format`    | Met en forme tout le code (Prettier)                     |
| `pnpm build`     | Compile tous les paquets                                 |

La CI (`.github/workflows/ci.yml`) lance la mise en forme, le lint, les types, les tests et le
build à chaque pull request.

## Règles de code

- **TypeScript strict, `any` interdit.** Une donnée inconnue est typée `unknown`, puis validée.
- **Toute donnée reçue par l'API est validée par un schéma Zod**, déclaré dans
  `packages/shared` quand le front en a aussi besoin.
- **Les routes sont fermées par défaut.** Une route publique porte `@Public()`, et chaque usage
  se justifie en relecture de PR.
- **Un seul format d'erreur** pour toute l'API : `{ statusCode, error, message, details? }`
  (voir `packages/shared/src/errors.ts`). Aucune trace technique n'est renvoyée au client.
- **Chaque fonctionnalité arrive avec ses tests.**
- **Dépendances stables et figées** : pas de version de test (rc, beta), version exacte dans
  `package.json`. Une montée de version se fait dans une PR dédiée.
- Messages de commit : `type(portée): description` en français, par exemple
  `feat(api): ajoute la gestion des salles`.
