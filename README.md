# unilim-edt

Calendrier prévisionnel et génération des emplois du temps du département Informatique de
l'IUT du Limousin. Projet repris et réécrit par le groupe G8 (SAE S5A.01).

> **Pivot en cours.** L'application est en cours de réécriture sur une nouvelle stack.
> L'ancienne application Laravel reste disponible dans [`legacy/`](legacy/README.md) jusqu'à
> ce que la nouvelle version couvre toutes ses fonctionnalités.

## Stack

| Partie          | Technologie                             | Dossier           |
| --------------- | --------------------------------------- | ----------------- |
| API             | NestJS (TypeScript), Prisma             | `apps/api`        |
| Base de données | PostgreSQL                              | —                 |
| Front           | Vue 3 (TypeScript), Vite, vue-router    | `apps/web`        |
| Passerelle / H3 | Caddy 2 (HTTP/3 QUIC, TLS automatique)  | `infra/caddy`     |
| Types partagés  | Schémas Zod communs au front et à l'API | `packages/shared` |
| Solveur         | Python + OR-Tools (worker)              | `solver`          |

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
pnpm --filter @unilim-edt/api prisma:deploy
pnpm --filter @unilim-edt/api prisma:seed
pnpm dev
```

`pnpm dev` lance tout : la base et le solveur en conteneurs, puis l'API et le front sur la
machine. L'application est sur <http://localhost:5173>, l'API sur
<http://localhost:3000/api/health>. La base contient le jeu de démo : l'année 2024-2025 (38
semaines), les promotions BUT1 à BUT3 et un calendrier prévisionnel de 4 046 créneaux. Aucun
emploi du temps n'est placé : c'est la génération qui le produit (voir
[`apps/api/prisma/seed`](apps/api/prisma/seed/README.md)).

Le solveur tourne en conteneur, lancé par `pnpm dev` en même temps que la base. Sans lui, une
demande de génération reste « en attente » et l'écran finit par l'annoncer (voir
[`solver/README.md`](solver/README.md)). Après une modification du solveur, reconstruire son
image : `docker compose up -d --build solver`.

Pour tout lancer en conteneurs (base, migrations, API, solveur et passerelle HTTP/3 / front) :
`docker compose up --build`. L'application est alors accessible en HTTPS / HTTP/3 sur <https://localhost> (ports `80`, `443/tcp` et `443/udp` pour QUIC).

### Erreur 503 ou P1000

Vérifier que le mot de passe de `DATABASE_URL` correspond à `POSTGRES_PASSWORD` dans `.env`, puis relancer :

```bash
pnpm db:up
pnpm --filter @unilim-edt/api prisma:deploy
pnpm dev
```

Si le mot de passe du volume PostgreSQL est perdu, recréer la base (**efface les données locales**) :

```bash
docker compose down -v && pnpm db:up
pnpm --filter @unilim-edt/api prisma:deploy
pnpm --filter @unilim-edt/api prisma:seed
```

## Travailler sur sa partie

- **Carte de l'API** : [`docs/api.md`](docs/api.md) liste toutes les routes, par axe, avec ce
  qui est fait et ce qui reste à écrire. Une route pas encore écrite répond
  `501 À implémenter (axe « … »)`, et le front affiche ce message.
- **Connexion** : `admin` / `admin123`, comme avant. Le jeu de démo pose le mot de passe de
  chaque compte sur le modèle des seeders d'origine : `reader` / `reader123`,
  `extended` / `extended123`, et pour un enseignant son trigramme en minuscules suivi de
  `123` (par exemple `co` / `co123`). Un enseignant doit choisir son mot de passe personnel à
  sa première connexion ; les trois comptes de service en sont dispensés.
- **Raccourci de développement** : tant que personne ne s'est connecté, l'utilisateur désigné
  par `DEV_USER` dans `.env` est considéré comme connecté — pratique pour travailler sur un
  écran sans se reconnecter à chaque redémarrage. Une vraie session prend le dessus, et le
  réglage est refusé en production. Laisser la valeur vide pour le désactiver.
- **Front** : les appels à l'API passent par `apps/web/src/services`. Ces services traduisent
  les réponses de la nouvelle API vers les types historiques du front
  (`services/adapters.ts`) : les composants repris de l'ancienne application n'ont pas eu à
  changer.
- **Génération des emplois du temps** : l'API ne résout rien, elle dépose une demande dans
  la table `generations`. Le worker `solver/` la traite et écrit les cours placés. L'écran suit
  l'avancement en relisant la demande.
- **Dette connue du front** (axe « Front ») : le front passe désormais Prettier, ESLint et le
  typecheck comme le reste du dépôt. Il reste environ 300 **avertissements** ESLint de typage
  (`any` hérités des réponses d'API de l'ancienne application), volontairement laissés en
  avertissement pour ne pas bloquer la CI : ils se résorbent écran par écran. Année n° 1 écrite
  en dur dans quelques composants.

  L'arborescence est rangée ainsi :

  | Dossier                                                              | Contenu                                                                                               |
  | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
  | `ui/`                                                                | composants génériques, sans logique métier (`form/`, `popup/`, `list/`, `navigation/`)                |
  | `features/<domaine>/`                                                | un dossier par domaine : `calendar`, `timetable`, `groups`, `rooms`, `teachers`, `teachings`, `years` |
  | `pages/`                                                             | une page par route, cf. `router.ts`                                                                   |
  | `layouts/`, `stores/`, `services/`, `composables/`, `types/`, `api/` | inchangés                                                                                             |

  Un composant appelé par une seule page reste dans son domaine ; il ne monte dans `ui/` que
  lorsqu'un deuxième domaine s'en sert.

## Base de données

Le schéma est décrit dans [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma).

| Commande (préfixe `pnpm --filter @unilim-edt/api`) | Effet                                                  |
| -------------------------------------------------- | ------------------------------------------------------ |
| `prisma:migrate -- --name <nom>`                   | Crée une migration après une modification du schéma    |
| `prisma:deploy`                                    | Applique les migrations en attente                     |
| `prisma:seed`                                      | Charge le jeu de démo (base vide uniquement)           |
| `prisma:reset`                                     | **Efface la base locale** et réapplique les migrations |
| `prisma:generate`                                  | Régénère le client TypeScript après un changement      |

`prisma:reset` ne recharge pas le jeu de démo : enchaîner avec `prisma:seed`, sinon
l'application démarre sur une base vide.

Une contrainte que Prisma ne sait pas exprimer (CHECK) s'ajoute à la main dans le fichier SQL
de la migration : créer la migration avec `--create-only`, compléter le SQL, puis l'appliquer.

### La base ne correspond plus au schéma

Une erreur du type `column ... does not exist` ou `table ... does not exist`, aux tests ou au
démarrage, signifie que la base locale a été créée avec une version antérieure du schéma.
Pour le vérifier :

```bash
pnpm --filter @unilim-edt/api exec prisma migrate status
```

Si la réponse indique que les historiques ont divergé (« the last common migration is: null »),
aucune migration ne peut rattraper l'écart : il faut repartir d'une base neuve.

```bash
pnpm --filter @unilim-edt/api prisma:reset
pnpm --filter @unilim-edt/api prisma:seed
```

## Mails

L'API envoie un mail dans deux cas : à la création d'un compte et à la réinitialisation d'un
mot de passe. Les deux contiennent un mot de passe provisoire, qui ne sert qu'une fois — à la
première connexion, la personne choisit le sien.

En développement, **rien ne part vers l'extérieur** : Mailpit capte tout.

```bash
docker compose up -d mailpit
```

Les mails s'affichent ensuite sur <http://127.0.0.1:8025>.

Trois variables dans le `.env` (voir `.env.example`) :

| Variable    | Effet                                                        |
| ----------- | ------------------------------------------------------------ |
| `SMTP_HOST` | `127.0.0.1` depuis la machine, `mailpit` dans docker compose |
| `SMTP_PORT` | `1025`                                                       |
| `MAIL_FROM` | adresse affichée comme expéditeur                            |

**`SMTP_HOST` vide vaut « pas de serveur »** : les mails sont alors écrits dans les logs au lieu
d'être envoyés, mot de passe provisoire compris. C'est ce qui permet aux tests et à la CI de
tourner sans SMTP, et ça évite qu'une installation sans serveur de mail empêche de créer des
comptes. En production, l'API le signale par une erreur dans les logs au démarrage.

Un envoi qui échoue n'annule pas l'opération : le compte est créé, son mot de passe est posé, et
l'échec est tracé dans les logs. L'administrateur relance une réinitialisation depuis l'écran
Utilisateurs. **Il n'en est pas averti dans l'interface** — c'est suivi à part.

## Commandes utiles

| Commande                       | Effet                                                        |
| ------------------------------ | ------------------------------------------------------------ |
| `pnpm dev`                     | Tout : base, solveur, API et front                           |
| `pnpm dev:app`                 | API et front seuls, sans toucher aux conteneurs              |
| `pnpm dev:api`                 | API seule, rechargée à chaque sauvegarde                     |
| `pnpm dev:web`                 | Front seul (Vite)                                            |
| `pnpm db:up`                   | Démarre PostgreSQL seul                                      |
| `docker compose up -d mailpit` | Boîte aux lettres de développement (<http://127.0.0.1:8025>) |
| `pnpm lint`                    | Vérifie le code (ESLint)                                     |
| `pnpm typecheck`               | Vérifie les types de tout le dépôt, front compris            |
| `pnpm typecheck:web`           | Vérifie les types du front seul                              |
| `pnpm test`                    | Lance tous les tests (la base doit être démarrée)            |
| `pnpm format`                  | Met en forme tout le code (Prettier)                         |
| `pnpm build`                   | Compile tous les paquets                                     |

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
