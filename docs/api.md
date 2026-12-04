# Carte de l'API

Toutes les routes sont sous `/api` et fermées par défaut : il faut être connecté, et les
modifications sont réservées à l'administrateur (`ADMIN`) sauf mention contraire. Les données
échangées sont décrites dans [`packages/shared`](../packages/shared/src).

**Fait** : route implémentée et testée. **501** : route déclarée (adresse, rôle) mais pas encore
écrite ; elle répond `501 À implémenter (axe « … »)`. Chercher `toImplement(` dans
`apps/api/src` liste tout ce qui reste.

## Axe « Auth et utilisateurs »

| Méthode | Adresse                     | Rôle     | État | Rôle de la route                                                    |
| ------- | --------------------------- | -------- | ---- | ------------------------------------------------------------------- |
| GET     | `/auth/me`                  | connecté | fait | Utilisateur connecté (bouchonné par `DEV_USER`)                     |
| POST    | `/auth/login`               | public   | fait | Connexion, crée la session                                          |
| POST    | `/auth/logout`              | connecté | fait | Déconnexion                                                         |
| POST    | `/auth/personal-password`   | connecté | fait | Remplace le mot de passe provisoire                                 |
| POST    | `/auth/change-password`     | connecté | fait | Change le mot de passe après vérification de l'ancien               |
| GET     | `/roles`                    | connecté | fait | Rôles et leur libellé                                               |
| GET     | `/users`, `/users/:id`      | ADMIN    | fait | Comptes (jamais de mot de passe dans les réponses)                  |
| POST    | `/users`                    | ADMIN    | fait | Crée un compte (sans mot de passe pour l'instant)                   |
| PATCH   | `/users/:id`                | ADMIN    | fait |                                                                     |
| DELETE  | `/users/:id`                | ADMIN    | fait | 409 s'il enseigne encore dans des cours, 403 pour un administrateur |
| POST    | `/users/:id/reset-password` | ADMIN    | fait | Mot de passe provisoire envoyé par mail                             |

Se connecter dépose un cookie de session signé (`edt_session`, `HttpOnly`, `SameSite=Lax`,
12 h). Un compte qui n'a qu'un mot de passe provisoire (création ou réinitialisation) doit
choisir son mot de passe définitif avant d'accéder au reste (`mustChoosePassword`). Aucun compte
n'y échappe : les comptes de démo `admin`, `reader` et `extended` reçoivent directement un mot
de passe définitif au seed.

Les réponses de `/users` indiquent `hasPassword` : vrai si le mot de passe définitif est posé,
faux tant que le compte n'a que son mot de passe provisoire.

## Axe « Référentiels »

| Méthode            | Adresse                                           | État | Remarque                                                                                                            |
| ------------------ | ------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------- |
| GET, POST          | `/years`                                          | fait | Liste triée par date de rentrée (sans date : à la fin) ; création : périodes et semaines comprises                  |
| GET                | `/years/:yearId`                                  | fait | Avec ses périodes                                                                                                   |
| POST               | `/years/:yearId/clone`                            | fait | Copie tout sauf les cours placés et les ajustements d'heures                                                        |
| PATCH              | `/years/:yearId`                                  | fait | Nom, date de rentrée, zone scolaire, pause déjeuner (`ADMIN`)                                                       |
| GET, POST          | `/years/:yearId/holidays`                         | fait | Jours fériés et vacances (création : `ADMIN`)                                                                       |
| PATCH, DELETE      | `/holidays/:id`                                   | fait | `ADMIN` ; une vacance modifiée recalcule les semaines                                                               |
| POST               | `/years/:yearId/holidays/sync`                    | fait | `{ zone? }` (Zone A, B, C, Corse) ; remplace les vacances                                                           |
| POST               | `/years/:yearId/recalculate-weeks`                | fait | Dates des semaines, en sautant les vacances (`ADMIN`)                                                               |
| GET                | `/years/:yearId/weeks`, `/weeks/:weekId`          | fait | `isCompleted` : semaine réalisée                                                                                    |
| PATCH              | `/weeks/:weekId`                                  | fait | Marque une semaine réalisée, ou la rouvre (`{ isCompleted }`, `ADMIN`) ; réalisée, son EDT ne se modifie plus (409) |
| GET                | `/years/:yearId/alerts`                           | fait |                                                                                                                     |
| GET, POST          | `/years/:yearId/promotions`                       | fait | Arbre promotions → groupes → sous-groupes, sans les archivés (`?includeArchived=true` pour les avoir)               |
| GET, PATCH, DELETE | `/promotions/:id`                                 | fait | Suppression refusée si utilisée (409)                                                                               |
| POST               | `/promotions/:id/groups`                          | fait |                                                                                                                     |
| GET, PATCH, DELETE | `/groups/:id`                                     | fait | `PATCH { archived }` : archivage refusé (409) si le groupe ou un de ses sous-groupes est utilisé                    |
| POST               | `/groups/:id/subgroups`                           | fait |                                                                                                                     |
| GET, PATCH, DELETE | `/subgroups/:id`                                  | fait | `PATCH { archived }` : archivage refusé (409) si le sous-groupe est utilisé                                         |
| GET, POST          | `/rooms`                                          | fait |                                                                                                                     |
| GET, PATCH, DELETE | `/rooms/:id`                                      | fait |                                                                                                                     |
| GET, POST          | `/rooms/:id/availabilities` (`?yearId=`)          | fait | Plages disponibles / indisponibles                                                                                  |
| DELETE             | `/room-availabilities/:id`                        | fait |                                                                                                                     |
| GET, POST          | `/years/:yearId/teachers`                         | fait | Un enseignant = un compte + une année                                                                               |
| GET                | `/years/:yearId/teachers/user/:userId`            | fait | Enseignant lié à un compte sur une année                                                                            |
| GET                | `/years/:yearId/teachers/:teacherId/active-weeks` | fait | Identifiants des semaines où l'enseignant a des cours posés                                                         |
| GET, PATCH, DELETE | `/teachers/:id`                                   | fait |                                                                                                                     |
| GET, PUT           | `/teachers/:id/teachings`                         | fait | Enseignements rattachés par type et heures                                                                          |
| GET, POST          | `/teachers/:id/availabilities`                    | fait |                                                                                                                     |
| GET, POST          | `/teachers/:id/service-adjustments`               | fait | Ajustements des heures dues (POST : ADMIN, commentaire obligatoire ; un lecteur ne lit que les siens)               |
| DELETE             | `/service-adjustments/:id`                        | fait | ADMIN ; corps `{ comment }` obligatoire ; la ligne reste (date, auteur, raison)                                     |
| GET, POST          | `/teacher-categories`                             | fait | Catégories de personnel (POST : ADMIN) ; 409 si le nom existe déjà                                                  |
| PUT, DELETE        | `/teacher-categories/:id`                         | fait | ADMIN ; 409 à la suppression d'une catégorie encore attribuée                                                       |
| DELETE             | `/teacher-availabilities/:id`                     | fait |                                                                                                                     |
| GET, POST          | `/years/:yearId/teachings`                        | fait | Volumes `{ initial, continued }` ; `periodId` ou `promotionId` (toute l'année), pas les deux                        |
| GET, PATCH, DELETE | `/teachings/:id`                                  | fait | 409 si `promotionId` et des créneaux pour une autre promotion                                                       |
| GET, PUT           | `/teachings/:id/rooms`                            | fait | Salles possibles par type de cours                                                                                  |
| GET, PUT           | `/teachings/:id/teachers`                         | fait | Enseignants rattachés par type et heures                                                                            |
| GET, PATCH         | `/labels`, `/labels/:id`                          | fait | Libellés personnalisables                                                                                           |
| GET                | `/course-type-styles`                             | fait | Couleurs des types de cours                                                                                         |

## Axe « Calendrier et EDT »

| Méthode       | Adresse                                                         | État | Rôle de la route                                                                                                                                                                                                        |
| ------------- | --------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET           | `/weeks/:weekId/slots`                                          | fait | Créneaux prévisionnels d'une semaine                                                                                                                                                                                    |
| GET           | `/teachings/:id/planning`                                       | fait | Prévisionnel d'un enseignement, semaine par semaine (sa seule promotion s'il est sur toute l'année)                                                                                                                     |
| POST          | `/slots`                                                        | fait | Ajoute un créneau prévisionnel ; 400 s'il fait dépasser la capacité horaire de sa semaine, 404 si la semaine n'existe pas                                                                                               |
| PATCH, DELETE | `/slots/:id`                                                    | fait | Refusé (409) si la semaine du créneau est réalisée : son cours placé suivrait ; 400 si la durée, la neutralisation ou l'évaluation font dépasser la capacité horaire de la semaine                                      |
| POST          | `/slots/check-availability`                                     | fait | Vérifie qu'un créneau peut être ajouté                                                                                                                                                                                  |
| POST          | `/years/:yearId/slots/csv`                                      | fait | Importe le prévisionnel d'une année (CSV, champ `file`) : remplace les créneaux des semaines du fichier ; refusé (409) si l’une d’elles est réalisée ; `skippedSlots` : créneaux écartés (capacité, public introuvable) |
| GET           | `/weeks/:weekId/available-teachers`                             | fait | Enseignants disponibles une semaine                                                                                                                                                                                     |
| GET           | `/teachers/:id/service`                                         | fait | Service d'un enseignant (heures par type)                                                                                                                                                                               |
| GET           | `/timetable-entries` (`?weekId=` + un public, ou `?teacherId=`) | fait | Cours placés d'une semaine, ou d'un enseignant                                                                                                                                                                          |
| GET           | `/timetable-entries/:id`                                        | fait |                                                                                                                                                                                                                         |
| POST          | `/weeks/:weekId/timetable-entries`                              | fait | Ajoute un cours à la main ; posé, il passe les contrôles de placement (`details`)                                                                                                                                       |
| PATCH, DELETE | `/timetable-entries/:id`                                        | fait | Déplace, verrouille, change le public (`groupId` / `subgroupId`, selon le type du cours) ou retire un cours ; un refus liste ses raisons dans `details`                                                                 |
| POST          | `/timetable-entries/:id/duplicate`                              | fait | Duplique un cours (ADMIN) ; la copie part en attente, non verrouillée                                                                                                                                                   |
| POST          | `/timetable-entries/:id/postpone`                               | fait | Reporte un cours en attente à une autre semaine (ADMIN, `{ weekId }`) : copie en attente dans la semaine cible, original gelé (`postponement`)                                                                          |
| POST          | `/timetable-entries/:id/split`                                  | fait | Casse un TD en autonomie sans enseignant en un TP par sous-groupe actif (ADMIN) : le premier reprend la place du TD, les autres attendent ; 400 si le cours ne s'y prête pas, 409 si reporté ou semaine réalisée        |
| GET           | `/weeks/:weekId/placement-options`                              | fait | Où un cours peut être déplacé (#58), et pourquoi pas (`reasons` : une phrase par règle enfreinte)                                                                                                                       |
| GET           | `/years/:yearId/stats`                                          | fait | Statistiques                                                                                                                                                                                                            |
| GET           | `/years/:yearId/teacher-hours`                                  | fait | Données de l'export CSV des heures dues, **semaines réalisées seulement** (ADMIN, SUPERVISOR)                                                                                                                           |
| GET           | `/years/:yearId/service` (`?teachingId=`)                       | fait | Service par ressource et par semaine ; un lecteur enseignant n'a que le sien                                                                                                                                            |
| GET           | `/weeks/:weekId/waiting-counts`                                 | fait | Nombre de cours en attente par promotion, groupe, sous-groupe                                                                                                                                                           |
| GET           | `/weeks/:weekId/absent-teachers`                                | fait | Cours posés alors qu'un de leurs enseignants est indisponible (ADMIN)                                                                                                                                                   |
| GET           | `/years/:yearId/week-entry-counts` (`?promotionId=`)            | fait | Cours posés et en attente d'une promotion, une ligne par semaine de l'année (repères du sélecteur de semaine)                                                                                                           |

Le public de `/timetable-entries` est obligatoire et unique : `promotionId`, `groupId` ou
`subgroupId`. Demander un groupe renvoie aussi les cours de sa promotion et ceux de ses
sous-groupes ; demander un sous-groupe renvoie en plus ceux de son groupe — un étudiant suit bien
les CM de sa promotion, les TD de son groupe et les TP de son sous-groupe.

À la place d'un public, `teacherId` renvoie tous les cours d'un enseignant, toutes promotions
confondues ; `weekId` devient alors facultatif (sans lui, toute l'année). Un cours placé sans
enseignant propre est rattaché aux enseignants, et au remplaçant, de son créneau prévisionnel.
`GET /years/:yearId/teachers/:teacherId/active-weeks` donne les semaines où l'enseignant a des
cours posés. Tout utilisateur connecté peut les lire.

Tiers temps d'une évaluation, sur `/slots` et `/timetable-entries` (ajout, modification et
lecture) : `isExtraTimeIncluded` (vrai, valeur par défaut : compris dans `durationMinutes` ; faux :
ajouté) et `extraTimeMinutes` (le temps en plus saisi à la main, `null` s'il est calculé). Un tiers
temps compris aussi long que l'évaluation, ou ajouté plus long qu'elle, répond 400. Règles :
`docs/axes/calendrier-edt.md`.

Un cours verrouillé (`isLocked`) n'est ni déplacé ni effacé par la génération automatique.
Seul un cours posé dans la grille peut l'être (400 sinon) ; le remettre en attente le
déverrouille.

Un placement qui n'enfreint que l'indisponibilité (stricte) d'un enseignant répond **409** « Placement
à confirmer », avec les règles dans `details` : renvoyé avec `force: true`, il est enregistré. Toute
autre règle enfreinte répond 400, même avec `force`. `placement-options` marque ces créneaux dans
`forceable`.

Un cours en attente (sans jour ni heure) que la génération n'a pas pu placer porte le motif du
refus (`unplacedReason`), effacé dès qu'il est posé. `waiting-counts` donne, pour chaque public,
le nombre de cours que la zone d'attente affiche quand on le choisit : une promotion compte tous
ses cours, un groupe les siens, ceux de ses sous-groupes et ceux de sa promotion, un sous-groupe
les siens, ceux de son groupe et ceux de sa promotion.

## Axe « Solveur »

Ces routes sont **faites**. L'API ne résout rien elle-même : elle dépose une demande que le
worker `solver/` traite (voir [`solver/README.md`](../solver/README.md)). Sans worker en
marche, une demande reste « en attente ».

| Méthode | Adresse                                | Rôle     | État | Rôle de la route                                                                                                                           |
| ------- | -------------------------------------- | -------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| GET     | `/generation/constraints`              | connecté | fait | Contraintes et préférences proposées                                                                                                       |
| POST    | `/generations`                         | ADMIN    | fait | Demande une génération (202, la réponse est immédiate) ; `parameters` : réglages numériques (`cmMaxHoursPerDay`, `maxToleratedGapMinutes`) |
| POST    | `/generations/batches/:batchId/cancel` | ADMIN    | fait | Annule un lancement : arrête le solveur et remet l'EDT d'avant (409 si terminé ou semaine réalisée)                                        |
| GET     | `/generations/:id`                     | connecté | fait | État : en attente, en cours, terminée, échouée                                                                                             |
| GET     | `/generations?weekId=`                 | connecté | fait | Historique d'une semaine, le plus récent en premier                                                                                        |
| GET     | `/weeks/:weekId/generation-check`      | connecté | fait | À consulter avant de générer (`?promotionIds=1,2`) : cours des semaines passées sans cours placé ni reporté, volume horaire des groupes    |

Une demande porte sur **une semaine et une promotion** : la génération ne touche qu'aux cours
de cette promotion. Une deuxième demande sur le même couple, alors qu'une première est en
attente ou en cours, est refusée (409).

Réglages numériques (`parameters`, schéma `generationParametersSchema`) ; un réglage absent prend
sa valeur par défaut, et la demande enregistrée les contient tous :

- `cmMaxHoursPerDay` : heures de CM par jour avant pénalité, par tranches de 30 min entre 0,5 et
  11,5 (6 par défaut).
- `maxToleratedGapMinutes` : durée de trou tolérée, en minutes, de 0 à 360 par pas de 30 (0 par
  défaut). Seul l'excédent au-delà de cette durée est pénalisé, pour les trous des groupes comme
  pour ceux des enseignants.

## Implémenter une route « 501 »

1. Décrire les données échangées dans `packages/shared` (schéma Zod + type), puis
   `pnpm --filter @unilim-edt/shared build`.
2. Écrire la logique dans un service du module (`apps/api/src/modules/…`), le contrôleur ne
   faisant que valider et déléguer.
3. Remplacer `toImplement(…)` par l'appel au service ; garder le `@Roles` existant.
4. Ajouter les tests (`apps/api/test/*.e2e-spec.ts`) et mettre à jour ce tableau.
5. Côté front, le service ou le composant qui appelle déjà cette adresse n'a plus qu'à lire la
   réponse au bon format.
