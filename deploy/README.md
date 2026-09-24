# Mettre l'ancienne application en ligne

Cette configuration fait tourner l'application **telle qu'elle est aujourd'hui** sur le serveur
de l'IUT, le temps que le pivot (branche `pivot`) soit terminé. Le code de l'application n'est
pas modifié : ce dossier ne contient que ce qu'il faut pour la démarrer sans ses réglages de
développement.

## Ce qui change par rapport au développement

| | Développement | Serveur |
| --- | --- | --- |
| Base de données | sans mot de passe, port 3306 publié | mot de passe obligatoire, port non publié |
| phpMyAdmin | démarré sur le port 8080 | pas démarré |
| Mailpit | démarré sur le port 8025 | pas démarré ; les mails vont dans `storage/logs` |
| Écrans | serveur de développement (port 5173) | compilés une fois, servis comme des fichiers |
| Erreurs | affichées en détail | masquées (`APP_DEBUG=false`) |

## Première installation

```bash
git clone git@github.com:sae-s5-unilim/unilim-edt-g8AM.git ~/unilim-edt-legacy
cd ~/unilim-edt-legacy
git switch deploy/legacy
cp deploy/.env.prod.example .env
```

Compléter `DB_PASSWORD` et `DB_ROOT_PASSWORD` dans `.env` (deux mots de passe différents) :

```bash
openssl rand -base64 24
nano .env
```

Puis démarrer :

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Le premier démarrage prend **5 à 10 minutes** sans rien afficher : l'image s'installe, les
migrations s'appliquent, les données de démonstration se chargent et les écrans se compilent.
Suivre l'avancement :

```bash
docker compose -f docker-compose.prod.yml logs -f laravel.test
```

Le site répond quand les journaux affichent « Démarrage des services. ».

## Comptes

Les comptes sont ceux des données de démonstration, dont les mots de passe sont écrits dans le
dépôt : `admin` / `admin123`, `reader` / `reader123`, `extended` / `extended123`.

**À faire dès la première connexion** : se connecter en `admin`, puis changer le mot de passe
de chaque compte utilisé depuis l'écran « Configurations → Utilisateurs ».

## Mettre à jour

```bash
cd ~/unilim-edt-legacy
git pull
REBUILD_ASSETS=true docker compose -f docker-compose.prod.yml up -d --build
```

`REBUILD_ASSETS=true` recompile les écrans ; sans cette variable, ils sont réutilisés tels
quels.

## Arrêter, sauvegarder, restaurer

```bash
# Arrêter (les données sont conservées)
docker compose -f docker-compose.prod.yml down

# Sauvegarder la base dans un fichier daté
docker compose -f docker-compose.prod.yml exec -T mariadb \
  mariadb-dump -u root -p"$DB_ROOT_PASSWORD" provisional_calendar > ~/sauvegarde-$(date +%F).sql

# Restaurer une sauvegarde
docker compose -f docker-compose.prod.yml exec -T mariadb \
  mariadb -u root -p"$DB_ROOT_PASSWORD" provisional_calendar < ~/sauvegarde-2026-09-24.sql
```

## Défauts connus, à dire aux utilisateurs

Cette version est l'ancienne application : les anomalies relevées lors de la reprise sont
toujours là.

- Certaines adresses `/api/internal/*` répondent **sans être connecté**.
- **Générer un emploi du temps efface celui des autres promotions** de la même semaine.
- Une génération est **abandonnée au bout de 2 minutes**, alors qu'un calcul peut durer bien
  plus longtemps.
- L'application n'est joignable **qu'à travers le VPN étudiant**, et en HTTP simple : ne pas y
  saisir de données personnelles réelles.
- `npm run build` **ne fonctionne pas** : la commande vérifie les types avant de compiler, et
  cette vérification échoue sur une quarantaine d'erreurs présentes dans le code repris. Le
  script de démarrage appelle donc directement le compilateur (`npx vite build`).

Les données saisies ici **ne seront pas reprises** dans la nouvelle version : ce sont deux bases
différentes.
