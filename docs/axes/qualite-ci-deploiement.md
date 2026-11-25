# Axe Qualité, CI et déploiement

> Dernière vérification : 2026-11-24 (`main` à be6740d). Mettre à jour cette ligne à chaque relecture.

## Avant de dire « terminé »

`pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` doivent passer, et `pnpm build` pour
un changement qui touche la compilation. `pnpm test` demande la base démarrée (`pnpm db:up`). Les
tests du solveur (pytest) et son lint (ruff) sont à part : voir `solveur.md`.

## CI (`.github/workflows/ci.yml`, à chaque pull request)

Quatre jobs : **correction de la mise en forme** (PR uniquement, voir ci-dessous) ; **mise en forme,
lint et types** ; **tests et build** (audit des dépendances `pnpm audit --audit-level high`,
migrations sur une base de test, tests de l'API avec couverture, tests des autres paquets, build) ;
**solveur** (`ruff check` et `ruff format --check`, puis pytest avec couverture). La couverture
est publiée par périmètre dans le résumé du run (`.github/scripts/couverture.mjs`).

### Correction automatique de la mise en forme

Sur une PR dont la branche est dans le dépôt, le job « Correction de la mise en forme » lance
`pnpm format` (`prettier --write .`). S'il y a un écart, il ajoute à la branche un commit
`chore(ci): corrige la mise en forme avec prettier` (auteur `github-actions[bot]`), puis relance la
CI sur la branche par `workflow_dispatch` : un push fait avec `GITHUB_TOKEN` ne déclenche aucun
workflow, la relance est donc nécessaire pour tester le commit de correction.

- **Conséquence pour chacun** : après ce commit, la branche distante a un commit de plus que la
  branche locale. Faire `git pull --rebase` avant le push suivant.
- Le job ne vise **jamais `main`** : sur un push vers `main` (ou `pivot`), seul le job « mise en
  forme, lint et types » vérifie (`pnpm format:check`) et échoue si la mise en forme est mauvaise.
- Course avec un push de la personne : le push du job n'est jamais forcé, il est refusé si la
  branche a avancé ; le nouveau push relance de toute façon la CI.
- Limites : pas de correction pour une PR qui modifie `.github/workflows` (`GITHUB_TOKEN` ne peut pas
  pousser ces fichiers) ; si la branche est partie d'un `main` d'avant l'ajout de
  `workflow_dispatch`, la relance échoue (avertissement dans le run) : mettre la branche à jour.
- Que la relance par `workflow_dispatch` apparaisse bien dans les vérifications de la PR : non
  vérifié au moment de l'écriture (à confirmer sur une vraie PR).

## Couverture

Objectif du groupe : **80 % par périmètre** (API, front, solveur), jamais en moyenne globale : un bon
score d'un côté ne doit pas masquer un périmètre non testé. Aucun seuil bloquant pour l'instant.
Chaque fonctionnalité arrive avec ses tests. Mesure de l'API, du front et du paquet partagé :
`pnpm --filter <paquet> test:coverage` (Vitest, fournisseur v8 ; réglages dans
`apps/api/vitest.config.ts`, `apps/web/vite.config.ts`, `packages/shared/vitest.config.ts`) ;
solveur : `pytest-cov` (`solver/.coveragerc`). Les chiffres changent : les lire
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

### Images Docker : ni secret ni root

- **Un `.dockerignore` par contexte de build.** Celui de la racine ne vaut que pour les images
  construites depuis la racine (API, front). Le solveur se construit depuis `./solver` : son
  `solver/.dockerignore` exclut à lui seul `.env*`, les environnements virtuels (`.venv/`), les
  tests et les rapports de couverture, puisque son Dockerfile copie tout le dossier.
- **Les services durables ne tournent pas en root.** Les images finales de l'API, du solveur et du
  front ont chacune une instruction `USER`. Exception : `migrate` part de l'étape `build` de l'API
  et s'exécute en root, le temps d'appliquer les migrations.
- **Front (`apps/web/Dockerfile`) : Caddy tourne sous `caddy`** (uid et gid 1000). Le binaire de
  l'image officielle porte la capacité `cap_net_bind_service` : Caddy ouvre 80 et 443 (TCP, et UDP
  pour HTTP/3) sans autre privilège, les ports de compose et des Caddyfile ne changent pas.
  `skip_install_trust` (Caddyfile et Caddyfile.prod) évite l'erreur d'installation de la CA interne
  dans le magasin système, impossible sans root. Vérifier : `docker compose exec web id`.
- **Volumes `caddy-data` et `caddy-config`** (certificat interne, configuration enregistrée) : ils
  doivent appartenir à `caddy`. Un volume neuf hérite des droits de l'image, rien à faire. Un
  volume créé avant le passage sans root appartient à root, et `web` s'arrête sur
  `permission denied`. Le réapproprier une fois, ce qui garde le certificat interne :
  `docker compose run --rm --no-deps --user root web chown -R caddy:caddy /data /config` (en
  production, ajouter `-f docker-compose.prod.yml`, voir `deploy/README.md`).
- `gateway-dev` (passerelle de `pnpm dev:h3`) reste l'image Caddy officielle, en root : elle a ses
  propres volumes (`caddy-dev-data`, `caddy-dev-config`) pour ne pas écrire dans ceux de `web` des
  fichiers que celui-ci ne pourrait plus lire.

## Suivi

Jalon « Déploiement » ; `gh issue list --label dette`.
