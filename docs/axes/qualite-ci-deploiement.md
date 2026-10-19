# Axe Qualité, CI et déploiement

> Dernière vérification : 2026-10-19 (`main` à 1ae9783). Mettre à jour cette ligne à chaque relecture.

## Avant de dire « terminé »

`pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` doivent passer, et `pnpm build` pour
un changement qui touche la compilation. `pnpm test` demande la base démarrée (`pnpm db:up`). Les
tests du solveur (pytest) sont à part : voir `solveur.md`.

## CI (`.github/workflows/ci.yml`, à chaque pull request)

Trois jobs : **mise en forme, lint et types** ; **tests et build** (audit des dépendances
`pnpm audit --audit-level high`, migrations sur une base de test, tests de l'API avec couverture,
tests des autres paquets, build) ; **tests du solveur** (pytest avec couverture). La couverture est
publiée par périmètre dans le résumé du run (`.github/scripts/couverture.mjs`).

## Couverture

Objectif du groupe : **80 % par périmètre** (API, front, solveur), jamais en moyenne globale : un bon
score d'un côté ne doit pas masquer un périmètre non testé. Aucun seuil bloquant pour l'instant.
Chaque fonctionnalité arrive avec ses tests. Mesure de l'API : `pnpm --filter @unilim-edt/api
test:coverage` ; solveur : `pytest-cov` (`solver/.coveragerc`). Les chiffres changent : les lire
dans la CI, pas ici.

## Règles de dépendances

Versions stables uniquement (pas de rc, beta, next), figées à la version exacte. Une montée de version
se fait dans une PR dédiée. `pnpm audit` est dans la CI : une vulnérabilité haute bloque.

## Déploiement

- Fichiers : `docker-compose.yml` (développement), `docker-compose.prod.yml`, `deploy/`, `infra/caddy`
  (passerelle Caddy, HTTP/3, TLS automatique), Dockerfiles par application.
- `docker compose up --build` lance tout en conteneurs (base, migrations, API, solveur, passerelle) ;
  l'application est alors en HTTPS sur <https://localhost>.
- L'état réel des serveurs (ce qui est déployé, où, quelle branche) **n'est pas décrit ici** : le
  demander à la personne responsable du déploiement. Ne jamais déployer, ni réinitialiser un mot de
  passe ou des données sur un serveur sans accord explicite.

## Suivi

Jalon « Déploiement » ; `gh issue list --label dette`.
