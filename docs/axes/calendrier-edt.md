# Axe Calendrier prévisionnel et emploi du temps

> Dernière vérification : 2026-10-24 (`feat/165-choisir-groupe-creation-cours-edt` à b305951). Mettre à jour cette ligne à chaque relecture.

## Notions

- **Prévisionnel (`Slot`)** : ce qui doit être enseigné, semaine par semaine, pour **une**
  promotion, **un** groupe ou **un** sous-groupe. Base de la génération.
- **Cours placé (`TimetableEntry`)** : le résultat dans l'EDT, avec ses salles et ses enseignants.
  Un créneau prévisionnel est lié à son cours placé par `timetableEntryId`.
- Un public est toujours unique : `promotionId` | `groupId` | `subgroupId`. Demander un groupe renvoie
  aussi les cours de sa promotion ; demander un sous-groupe renvoie en plus ceux de son groupe (un
  étudiant suit les CM de sa promotion et les TD de son groupe).
- **Vue enseignant** : `GET /timetable-entries?teacherId=` (sans public) renvoie les cours d'un
  enseignant, toutes promotions confondues ; `weekId` y est facultatif. Un cours placé sans
  enseignant propre prend ceux de son créneau prévisionnel (et son remplaçant) : l'API l'affiche et
  le contrôle de placement le compte pour ces enseignants. L'écran EDT propose « Mon emploi du
  temps » à l'enseignant connecté.

## Où est le code

- API : `apps/api/src/modules/{calendar,timetable,stats}`. Routes : `docs/api.md`, section
  « Calendrier et EDT ». Schémas : `packages/shared/src/{calendar,timetable,stats}.ts`.
- Tests : `apps/api/test/calendar.e2e-spec.ts`, `timetable.e2e-spec.ts`.
- Front : `apps/web/src/features/{calendar,timetable}`, pages `AdminCalendarPage`, `TimetablePage`,
  `StatsPage`, composable `useDragAutoScroll`.

## Règles et invariants

- Ajout à la main : `POST /weeks/:weekId/timetable-entries` ; déplacement possible :
  `GET /weeks/:weekId/placement-options` ; vérification d'un créneau :
  `POST /slots/check-availability`.
- Les journées vont de 8 h à 19 h 30 et les créneaux se calent sur 30 minutes. L'API refuse une
  durée qui n'est pas un multiple de 30 min, pour un créneau prévisionnel comme pour un cours placé.
- Il n'y a **pas de contrainte de double réservation en base** : c'est l'API (et le solveur) qui
  contrôlent conflits et horaires. Toute modification d'un cours placé doit repasser par ces contrôles.
- `PATCH /timetable-entries/:id` revérifie le placement dès qu'il change le jour, l'heure, la durée,
  les enseignants ou les salles, **avec les valeurs envoyées** et non celles en base. Une modification
  qui n'y touche pas (cocher « évaluation ») n'est pas revérifiée. Un refus répond 400 avec une phrase
  par règle enfreinte dans `details` ; `placement-options` donne la première dans `reasons`. Les deux
  viennent de `findViolations` (`timetable.service.ts`) : une règle s'ajoute là, à sa place dans l'ordre.
- `POST /weeks/:weekId/timetable-entries` passe par les mêmes contrôles (`assertPlacementAllowed`)
  quand le cours est créé directement dans la grille, avec les enseignants et salles envoyés ; un
  cours créé en attente n'est pas vérifié.
- Le type d'un cours ajouté à la main fixe son public, comme pour un créneau prévisionnel : un CM
  vise toute la promotion, un TD un groupe, un TP un sous-groupe, une SAE n'importe quel public. Le
  groupe ou le sous-groupe doit appartenir à `promotionId`. L'API refuse le reste en 400 ; la
  fenêtre d'ajout (`AddSlotPopup.vue`) ne propose que les types et publics permis.
- Seules les indisponibilités `STRICT` bloquent un placement ; les `FLEXIBLE` sont des souhaits.
- Les heures dues et l'export des heures enseignants se calculent en **équivalent TD**
  (`/years/:yearId/teacher-hours`, réservé à `ADMIN` et `SUPERVISOR`).
- Disponibilités : toujours passer par `apps/api/src/common/availability.ts`, ne pas recalculer
  les plages à la main.
- **Cours en attente** : un `TimetableEntry` sans jour ni heure. S'il vient d'un refus de la
  génération, `unplacedReason` en donne le motif ; il est effacé dès que le cours est posé. Le
  sélecteur de public affiche leur nombre (`GET /weeks/:weekId/waiting-counts`), chaque cours
  compté sur son seul public (promotion entière, groupe ou sous-groupe).

## Pièges connus

- Un changement du modèle d'un créneau ou d'un cours placé se répercute à quatre endroits :
  schéma Prisma, schémas Zod partagés, `services/adapters.ts` du front, et `solver/repository.py` /
  `solver/writer.py` (le worker lit et écrit PostgreSQL directement).
- Le corps des requêtes est en **camelCase** : Zod ignore les clés inconnues, donc un corps en
  snake_case répond 200 sans rien écrire (bug déjà rencontré).

## Suivi

Jalon « Calendrier et EDT » ; `gh issue list --label back --label front`.
