# Axe Référentiels

> Dernière vérification : 2026-11-23 (`main` à c4499e1). Mettre à jour cette ligne à chaque relecture.

Années, périodes et semaines, promotions → groupes → sous-groupes, salles, enseignants,
enseignements, libellés, couleurs des types de cours.

## Où est le code

- API : `apps/api/src/modules/{years,groups,rooms,teachers,teachings,display}` (un contrôleur, un
  service, un module chacun). Routes : `docs/api.md`, section « Référentiels ».
- Schémas partagés : `packages/shared/src/referentials.ts`.
- Tests : `apps/api/test/referentials.e2e-spec.ts`.
- Front : `apps/web/src/features/{groups,rooms,teachers,teachings,years}`, pages `GroupsPage`,
  `TeachersTeachingsPage`, `TeachingsAssignmentsPage`, services `*Service.ts` dans `src/services`.

## Règles et invariants

- Un **enseignant = un compte + une année** (`/years/:yearId/teachers`).
- Le rattachement enseignements ↔ salles et ↔ enseignants se fait **par type de cours**
  (`/teachings/:id/rooms`, `/teachings/:id/teachers`, `/teachers/:id/teachings`).
- Volumes horaires d'un enseignement : `{ initial, continued }`, en heures.
- Supprimer un élément utilisé est **refusé (409)** ; les éléments rattachés partent en cascade.
- `POST /years/:yearId/clone` copie tout sauf les cours placés, pause déjeuner comprise.
- Une année porte sa pause déjeuner (`lunchStartTime`, `lunchEndTime`, #232), modifiable par
  `PATCH /years/:yearId` : voir `calendrier-edt.md`.
- Une année peut avoir une **date de rentrée** et une **zone scolaire** (`schoolZone` : Zone A, B, C ou
  Corse, Zone A par défaut) ; le même `PATCH /years/:yearId` les modifie. Les semaines reçoivent alors
  des dates (`startDate`, `endDate`).
- **Jours fériés et vacances** (module `holidays`) : `isVacation` distingue une période de vacances
  d'un jour férié ; seules les entrées `isActive` comptent. La synchronisation
  (`POST /years/:yearId/holidays/sync`) lit calendrier.api.gouv.fr et data.education.gouv.fr, avec un
  repli sur des calendriers intégrés si le réseau échoue, et **remplace toutes les vacances** de
  l'année (y compris celles saisies à la main) ; les jours fériés déjà présents sont conservés.
- `recalculate-weeks` date les semaines de cours à partir de la date de rentrée, en **sautant** les
  semaines dont au moins trois jours ouvrés tombent dans des vacances actives. Le solveur ne place
  rien un jour férié ou en vacances (`solveur.md`).
- Disponibilités des salles et des enseignants : plages `AVAILABLE` / `UNAVAILABLE` / `PREFERRED`
  avec une nature (`STRICT` ou `FLEXIBLE`), interprétées par `apps/api/src/common/availability.ts`
  (voir `donnees.md`). Une règle récurrente est matérialisée semaine par semaine (`recurrent = true`,
  `seriesId` partagé, `weekId` renseigné) ; toute la série peut être modifiée ou supprimée d'un coup
  (`PATCH` / `DELETE` sur `/series/:seriesId`), tandis qu'une exception ponctuelle supprime ou
  modifie la ligne d'une seule semaine (`DELETE` / `PATCH` sur `/:id`, détachant la ligne de sa série).
  Quand une semaine est ajoutée à l'année, `applyRecurringRulesToWeek` lui applique les séries
  récurrentes en cours.
- Un enseignement peut exiger des salles informatiques (champ ajouté par une migration d'octobre) ;
  le solveur le lit : voir `solveur.md`.
- Un enseignement peut **avoir lieu en autonomie** (`allowsAutonomy`, case « Peut avoir lieu en
  autonomie » de la page des enseignements) : SAÉ, Portfolio. Désactivé par défaut ; le jeu de démo
  le coche pour les titres « SAÉ », « SAE » et « Portfolio ». Effet sur la génération : `solveur.md`.

## Pièges connus

- Toute nouvelle donnée de référentiel lue par le solveur doit aussi être lue dans
  `solver/repository.py` (le worker lit PostgreSQL directement, pas l'API).
- Le front passe par `services/adapters.ts`, qui traduit la nouvelle API vers les anciens types :
  ajouter un champ côté API demande de le répercuter dans l'adaptateur (et son test).

## Suivi

Jalon « Référentiels » ; `gh issue list --label back --label front`.
