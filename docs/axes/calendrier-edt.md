# Axe Calendrier prévisionnel et emploi du temps

> Dernière vérification : 2026-10-22 (`main` à 76c3ada). Mettre à jour cette ligne à chaque relecture.

## Notions

- **Prévisionnel (`Slot`)** : ce qui doit être enseigné, semaine par semaine, pour **une**
  promotion, **un** groupe ou **un** sous-groupe. Base de la génération.
- **Cours placé (`TimetableEntry`)** : le résultat dans l'EDT, avec ses salles et ses enseignants.
  Un cours placé est lié à son créneau prévisionnel par `TimetableEntry.slotId` (unique : un créneau
  a au plus un cours placé).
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
  `POST /slots/check-availability`. Dans la fenêtre de modification d'un cours placé, un enseignant
  occupé à cet horaire est listé grisé (« Occupé ») et ne peut pas être assigné : la fenêtre
  revérifie avant d'enregistrer, et l'API refuse de toute façon (`… a déjà un cours à ce moment`).
  `endTime` de cette vérification est en minutes d'horloge (`endTimeFor`, `busyTeachers.ts`).
- Les journées vont de 8 h à 19 h 30 et les créneaux se calent sur 30 minutes. L'API refuse une
  durée qui n'est pas un multiple de 30 min, pour un créneau prévisionnel comme pour un cours placé.
- Il n'y a **pas de contrainte de double réservation en base** : c'est l'API (et le solveur) qui
  contrôlent conflits et horaires. Toute modification d'un cours placé doit repasser par ces contrôles.
- `PATCH /timetable-entries/:id` revérifie le placement dès qu'il change le jour, l'heure, la durée,
  les enseignants, les salles ou le public, **avec les valeurs envoyées** et non celles en base.
  Le public se change en envoyant `groupId` et `subgroupId` (un seul des deux, ou les deux à `null`
  pour la promotion entière) ; il doit être de la promotion du cours, qui ne change pas (#165). Une modification
  qui n'y touche pas (cocher « évaluation ») n'est pas revérifiée. Un refus répond 400 avec une phrase
  par règle enfreinte dans `details` ; `placement-options` donne la première dans `reasons`. Les deux
  viennent de `findViolations` (`timetable.service.ts`) : une règle s'ajoute là, à sa place dans l'ordre.
- Seules les indisponibilités `STRICT` bloquent un placement ; les `FLEXIBLE` sont des souhaits.
- Dupliquer un cours (`POST /timetable-entries/:id/duplicate`, EDT seulement) crée une copie dans
  la même semaine, **en attente** et **non verrouillée**, avec le même public, les mêmes salles et
  enseignants. Elle n'a pas de `slotId` (unique) : elle n'est rattachée à aucun créneau prévisionnel,
  donc si l'original n'a pas d'enseignant à lui, la copie reprend ceux de son créneau (et le
  remplaçant) comme enseignants directs.
  Aucun contrôle de placement n'est fait, puisqu'elle n'est pas posée.
- **Seule l'indisponibilité d'un enseignant peut être forcée** (règle `forceable` dans
  `findViolations`) : l'API répond 409 « Placement à confirmer », le front affiche
  `ConfirmViolationsPopup` puis renvoie avec `force: true` (`composables/useConfirmPlacement.ts`).
  Les grilles laissent déposer un cours sur une case `forceable` de `placement-options`. Toutes les
  autres règles (ouverture, pause, chevauchements, salle indisponible) restent des refus.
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
