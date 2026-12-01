# Axe Référentiels

> Dernière vérification : 2026-11-30 (`main` à d389e17, branche des enseignements sur toute l'année). Mettre à jour cette ligne à chaque relecture.

Années, périodes et semaines, promotions → groupes → sous-groupes, salles, enseignants,
enseignements, libellés, couleurs des types de cours.

## Où est le code

- API : `apps/api/src/modules/{years,groups,rooms,teachers,teachings,display,holidays}` (un
  contrôleur et un module chacun). Routes : `docs/api.md`, section « Référentiels ». Les modules
  les plus chargés ont un fournisseur par responsabilité (#526) :
  - `teachings/` : `teachings.service.ts` (enseignements), `teaching-volumes.ts` (volumes horaires
    déduits du prévisionnel, fonctions pures), `teaching-links.service.ts` (salles possibles et
    enseignants rattachés) et `teacher-assignments.ts` (leur mise en forme et leurs tris).
  - `holidays/` : `holidays.service.ts` (saisie à la main), `holidays-sync.service.ts`
    (synchronisation), `official-calendar.client.ts` (sources officielles et repli),
    `jours-feries-vacances.ts` (jours fériés et vacances calculés, utilisés aussi par le jeu de
    démo), `week-dating.service.ts` et `week-dating.ts` (`recalculate-weeks`).
- Schémas partagés : `packages/shared/src/referentials.ts`.
- Tests : `apps/api/test/referentials.e2e-spec.ts`, `teachings.e2e-spec.ts`, `holidays.e2e-spec.ts`
  (sources officielles coupées : la synchronisation y retombe sur les jours fériés et vacances
  calculés) ; unitaires à côté du code (`*.spec.ts`).
- Front : `apps/web/src/features/{groups,rooms,teachers,teachings,years}`, pages `GroupsPage`,
  `TeachersTeachingsPage`, `TeachingsAssignmentsPage`, services `*Service.ts` dans `src/services`.

## Règles et invariants

- Un **enseignant = un compte + une année** (`/years/:yearId/teachers`).
- **Catégorie de personnel** (`/teacher-categories`, module `teacher-categories`) : commune à toutes
  les années, réglée dans Configurations › Catégories de personnel. Elle porte les heures dues
  (équivalent TD, vide = aucune) et les plafonds du solveur (heures par semaine et par jour, cours
  d'affilée, regroupement des jours). Un nom n'existe qu'une fois ; une catégorie attribuée ne se
  supprime pas (409). Un enseignant pointe vers sa catégorie (`categoryId`, facultatif).
- **Ajustements d'heures dues** (`/teachers/:id/service-adjustments`,
  `teachers/service-adjustments.service.ts`) : heures en plus ou en moins pour l'année, commentaire
  obligatoire, auteur et date ; une suppression demande aussi une raison et garde la ligne. Saisie par
  l'administrateur, dans la fenêtre d'un enseignant (`ServiceAdjustmentsEditor.vue`).
- Le rattachement enseignements ↔ salles et ↔ enseignants se fait **par type de cours**
  (`/teachings/:id/rooms`, `/teachings/:id/teachers`, `/teachers/:id/teachings`).
- Volumes horaires d'un enseignement : `{ initial, continued }`, en heures.
- Supprimer un élément utilisé est **refusé (409)** ; les éléments rattachés partent en cascade.
- **Archivage des groupes et sous-groupes** (`archived: boolean` sur `Group` et `Subgroup`) : un
  groupe ou sous-groupe inutilisé dans l'année (aucun `Slot` ni `TimetableEntry` rattaché) peut être
  archivé/désarchivé via `PATCH /groups/:id` ou `PATCH /subgroups/:id` (refusé en **409** s'il est
  utilisé). Les routes de lecture (`/years/:yearId/promotions`, `/promotions/:id`, `/groups/:id`)
  et le solveur (`load_promotion_tree`) excluent les archivés par défaut, sauf avec
  `?includeArchived=true` (utilisé dans `GroupsPage`). Le calendrier prévisionnel n'affiche pas
  leurs lignes et la vérification avant génération ne compare pas leur volume horaire.
- `POST /years/:yearId/clone` copie tout sauf les cours placés et les ajustements d'heures dues
  (propres à une année), pause déjeuner comprise. Les champs sont recopiés un par un dans
  `years.service.ts` : un champ ajouté à un modèle copié doit y être ajouté aussi, et vérifié par le
  test « Duplication d'une année » (`referentials.e2e-spec.ts`), sinon la copie reprend sa valeur
  par défaut sans erreur.
- `GET /years` renvoie les années **par date de rentrée**, puis par nom (nombres comparés comme des
  nombres) et identifiant ; celles sans date de rentrée viennent à la fin. Le nom n'est donc pas
  forcément de la forme « 2025-2026 ». Le sélecteur d'année du front (`stores/yearsStore.ts`) passe
  de l'une à la suivante dans cet ordre et s'ouvre sur la dernière qui a une date de rentrée
  (`latestYearIndex`).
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
- Disponibilités des salles et des enseignants : plages `AVAILABLE` / `UNAVAILABLE` avec une nature, un
  **motif facultatif** (`reason`, 200 caractères au plus, vide = sans motif ; repris par toute la série et
  copié au clonage d'une année, affiché quand la plage grise une salle),
  interprétées par `apps/api/src/common/availability.ts` (voir `donnees.md`).
- Un enseignement peut exiger des salles informatiques (champ ajouté par une migration d'octobre) ;
  le solveur le lit : voir `solveur.md`.
- Un enseignement a **un semestre** (`periodId`) **ou toute l'année d'une promotion**
  (`promotionId`, EE1A pour BUT1), jamais les deux (contrainte CHECK, 400 si les deux sont envoyés ;
  en modification, choisir l'un vide l'autre). La promotion doit être de la même année (400). Le
  rattacher à une promotion est refusé (409) s'il a des créneaux pour une autre promotion : le
  prévisionnel ne les montrerait plus. Effets : il apparaît dans chaque semestre de sa promotion
  (listes du prévisionnel et des enseignements, mention « Toute l'année »), le prévisionnel ne
  montre que les lignes de sa promotion, et la page Configurations › Enseignements ne le montre que
  sous elle. Formulaires : groupe « Toute l'année » de la liste « Période »
  (`features/teachings/teachingPeriods.ts`). La duplication d'une année recopie la promotion. Le
  solveur ne lit pas le semestre d'un enseignement : rien à changer pour la génération.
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
