# Mettre l'application en ligne sur le serveur de l'IUT

Serveur : `iutinfo-2609-05.unilim.fr`, adresse `164.81.120.90`, joignable depuis le réseau de
l'IUT ou à travers le VPN étudiant.

Adresse de l'application : **<https://164.81.120.90>**

## Ce qu'il faut savoir avant

**Par son nom, l'application ne s'ouvre dans aucun navigateur.** Le domaine `unilim.fr` figure
dans la liste HSTS préchargée de Chrome, Firefox, Edge et Brave : ils réécrivent l'adresse en
`https://` et refusent tout certificat non reconnu, sans possibilité de passer outre. La règle
porte sur les noms de domaine, pas sur les adresses IP, d'où l'accès par IP.

**Le certificat est auto-signé.** Le navigateur affiche un avertissement à la première visite, à
accepter une fois par poste. Un certificat reconnu suppose une demande à l'équipe technique de
l'IUT.

**Le HTTPS est obligatoire, même ainsi.** En production, l'API marque le cookie de session
`Secure`, et un navigateur ne renvoie pas un tel cookie sur une connexion HTTP. En HTTP simple,
la connexion semblerait réussir mais personne ne resterait connecté.

**Le compte `iut` n'a pas les droits d'administration** sur cette machine, et ne doit pas les
avoir. Tout passe par Docker.

## Première installation

```bash
git clone git@github.com:sae-s5-unilim/unilim-edt-g8AM.git ~/unilim-edt
cd ~/unilim-edt
cp deploy/.env.prod.example .env
```

Remplir les deux secrets :

```bash
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|; s|^SESSION_SECRET=.*|SESSION_SECRET=$(openssl rand -base64 48)|" .env
```

Puis démarrer :

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

La première construction prend une dizaine de minutes. Suivre le démarrage :

```bash
docker compose -f docker-compose.prod.yml logs -f api
```

### Charger les données de démonstration

La base démarre vide : les migrations créent les tables, elles ne remplissent rien. Pour une
démonstration :

```bash
docker compose -f docker-compose.prod.yml run --rm migrate ./node_modules/.bin/tsx prisma/seed/seed.ts
```

`prisma db seed` ne fonctionne pas ici : Prisma lance `tsx` sans le chercher dans
`node_modules/.bin`, et le binaire n’est pas dans le `PATH` du conteneur. D’où l’appel direct.

Comptes créés : `admin`, `reader`, `extended`, mot de passe `admin123`. **Les changer
immédiatement** dans Configurations → Utilisateurs : l'application est joignable par tout le
réseau de l'IUT.

## Mettre à jour

```bash
cd ~/unilim-edt
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Les migrations s'appliquent toutes seules : le service `migrate` s'exécute avant l'API, et l'API
ne démarre que s'il a réussi.

**Une seule fois, à la première mise à jour qui fait tourner Caddy sans root.** Les volumes de
Caddy (certificat interne, configuration) ont été écrits par root : Caddy ne peut plus les lire et
le service `web` s'arrête aussitôt. Les rendre à l'utilisateur `caddy`, puis relancer :

```bash
docker compose -f docker-compose.prod.yml run --rm --no-deps --user root web chown -R caddy:caddy /data /config
```

```bash
docker compose -f docker-compose.prod.yml up -d web
```

Le certificat interne est conservé : pas de nouvel avertissement dans les navigateurs qui l'ont
déjà accepté.

## Sauvegarder et restaurer

```bash
docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U edt unilim_edt | gzip > ~/sauvegardes/edt-$(date +%F).sql.gz
```

```bash
gunzip -c ~/sauvegardes/edt-2026-10-06.sql.gz | docker compose -f docker-compose.prod.yml exec -T postgres psql -U edt unilim_edt
```

## Ce qui tourne

| Service    | Rôle                                                     | Ports ouverts    |
| ---------- | -------------------------------------------------------- | ---------------- |
| `web`      | Caddy : sert le front compilé, relaie `/api` vers NestJS | 80, 443, 443/udp |
| `api`      | NestJS                                                   | aucun            |
| `postgres` | base de données                                          | aucun            |
| `solver`   | génération des emplois du temps                          | aucun            |
| `migrate`  | applique les migrations puis s'arrête                    | aucun            |

Seul Caddy est joignable. La base et l'API ne sont accessibles que depuis les autres conteneurs.

Ni Mailpit ni `gateway-dev` ne sont démarrés. La passerelle de développement ouvre elle aussi les
ports 80 et 443 : la lancer ici provoquerait `address already in use`.

## En cas de problème

**L'API s'arrête au démarrage avec « DEV_USER : interdit en production ».** Le raccourci de
connexion est refusé en production. Retirer la ligne `DEV_USER` du `.env`.

**`address already in use` sur le port 80.** Un reste d'un démarrage précédent :

```bash
docker ps -a
docker compose -f docker-compose.prod.yml down --remove-orphans
```

Si le port reste pris par un service de la machine, l'identifier en root :
`ss -tlnp | grep ':80 '`.

**`rm -rf` refusé sur le dossier du projet.** Les fichiers écrits par les conteneurs
appartiennent à root. Se les réapproprier avec un conteneur, puis supprimer :

```bash
docker run --rm -v ~/unilim-edt:/cible alpine chown -R $(id -u):$(id -g) /cible
```

**`web` s'arrête avec `open /data/caddy/pki/authorities/local/root.crt: permission denied`.**
Les volumes de Caddy appartiennent encore à root : voir « Mettre à jour ».

**La connexion HTTPS par l'adresse IP échoue avec `tlsv1 alert internal error`.** Un client qui
vise une IP n'envoie pas de SNI : `default_sni {$PUBLIC_HOST}` dans `infra/caddy/Caddyfile.prod`
dit à Caddy quel site servir. Vérifier que la ligne est présente et que `PUBLIC_HOST` est défini.

**Ne pas modifier les fichiers du dépôt directement sur le serveur.** Une modification locale
bloque le `git pull` suivant (« Vos modifications locales … seraient écrasées »). Elle passe par
une PR, comme le reste.

**Le navigateur affiche `ERR_CONNECTION_REFUSED` sur le nom de domaine.** C'est le HSTS décrit
plus haut. Utiliser l'adresse IP.

## Mails

Aucun serveur SMTP n'est déclaré : l'API écrit les mails dans ses journaux au lieu de les
envoyer. Le mot de passe provisoire d'un nouveau compte se lit avec :

```bash
docker compose -f docker-compose.prod.yml logs api | grep -i "mot de passe"
```

## L'ancienne application

Elle tournait depuis la branche `deploy/legacy`, dans `~/unilim-edt-legacy`. Elle n'est plus
nécessaire et occupe les mêmes ports : l'arrêter avant d'installer celle-ci.
