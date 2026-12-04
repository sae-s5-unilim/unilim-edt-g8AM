# Axe Calendrier prévisionnel et emploi du temps

> Dernière vérification : 2026-12-04 (`main` à b664356). Mettre à jour cette ligne à chaque relecture.

## Notions

- **Prévisionnel (`Slot`)** : ce qui doit être enseigné, semaine par semaine, pour **une**
  promotion, **un** groupe ou **un** sous-groupe. Base de la génération.
- **Cours placé (`TimetableEntry`)** : le résultat dans l'EDT, avec ses salles et ses enseignants.
  Un cours placé est lié à son créneau prévisionnel par `TimetableEntry.slotId` (unique : un créneau
  a au plus un cours placé).
- Un public est toujours unique : `promotionId` | `groupId` | `subgroupId`. Demander un groupe renvoie
  aussi les cours de sa promotion et ceux de ses sous-groupes ; demander un sous-groupe renvoie en
  plus ceux de son groupe (un étudiant suit les CM de sa promotion, les TD de son groupe et les TP
  de son sous-groupe : la vue d'un groupe montre donc les TP de chacun de ses sous-groupes, côte à
  côte quand ils ont lieu en même temps).
- **Vue enseignant** : `GET /timetable-entries?teacherId=` (sans public) renvoie les cours d'un
  enseignant, toutes promotions confondues ; `weekId` y est facultatif. Un cours placé sans
  enseignant propre prend ceux de son créneau prévisionnel (et son remplaçant) : l'API l'affiche et
  le contrôle de placement le compte pour ces enseignants. L'écran EDT propose « Mon emploi du
  temps » à l'enseignant connecté.

## Où est le code

- API : `apps/api/src/modules/{calendar,timetable,stats}`. Routes : `docs/api.md`, section
  « Calendrier et EDT ». Schémas : `packages/shared/src/{calendar,timetable,stats,service}.ts`.
  Un fournisseur par responsabilité (#526) :
  - `calendar/` : `calendar.service.ts` (créneaux prévisionnels et prévisionnel d'un enseignement),
    `calendar-availability.service.ts` (enseignants d'une semaine, `checkAvailability`),
    `provisional-csv-import.service.ts` (import CSV, écritures), `provisional-csv.ts` (lecture du
    fichier et correspondances semaines, matières, enseignants, fonctions pures), `csv-audience.ts`
    (public d'une ligne du fichier), `weekly-capacity.ts` (capacité horaire d'une semaine, fonctions
    pures) et `weekly-capacity-context.ts` (ses lectures en base).
  - `timetable/` : `timetable.service.ts` (lecture, ajout, copie, report, modification,
    suppression), `placement-rules.ts` (règles de placement, `findViolations`, fonctions pures),
    `placement-context.service.ts` (charge ce que les règles jugent : autres cours de la semaine,
    indisponibilités, jours fériés, pause déjeuner), `timetable-audience.service.ts` (publics :
    filtre de lecture, `resolveAudience`), `entry-update.ts` (règles d'une modification : report,
    verrou, colonnes à écrire), `waiting-counts.ts`, `timetable-entry.mapper.ts` (`toEntry`).
- Tests : `apps/api/test/calendar.e2e-spec.ts`, `calendar-csv.e2e-spec.ts` (import CSV),
  `calendar-csv-roles.e2e-spec.ts`, `timetable.e2e-spec.ts`, `service.e2e-spec.ts`,
  `week-completion.e2e-spec.ts` (semaine réalisée) ; unitaires à
  côté du code (`*.spec.ts`).
- Front : `apps/web/src/features/{calendar,timetable}`, pages `AdminCalendarPage`, `TimetablePage`,
  `StatsPage`, composable `useDragAutoScroll`.
- **Mise en page du prévisionnel** (`CalendarTable.vue`) : un seul cadre défile dans les deux sens,
  à la hauteur de l'écran, si bien que sa barre horizontale reste en bas ; l'en-tête reste en haut,
  les semaines à gauche et les heures à droite (`sticky`). Deux dispositions, au choix de chacun
  (lecteurs compris) et gardées dans le navigateur (`localStorage`, clé `edt_calendrier_disposition`,
  lecture protégée, `weekColumns.ts`) : **semaines en lignes** (par défaut, `CalendarContent.vue` ; tous les groupes d'une promotion y
  ont la même hauteur, celle du groupe qui a le plus de demi-groupes, même G8 qui n'en a qu'un :
  `leavesPerChild` et `evenLeaves`, `weekRowHeight.ts`) et
  **semaines en colonnes** (`CalendarWeekColumns.vue`, `CalendarColumnCell.vue` : une ligne par
  promotion, groupe et sous-groupe, les créneaux empilés, le total des heures à droite ; un trait
  sépare la colonne figée des publics des semaines qui défilent dessous). La colonne CM
  est plus étroite que les TD et TP : créneaux de 72 px au lieu de 96, sans largeur minimale (384 px
  pour les TD et TP).
- Sélecteur d'enseignement du calendrier (`features/calendar/CalendarTopBar.vue`) : liste triée par
  intitulé, les nombres comparés comme des nombres (`features/teachings/sortTeachings.ts`, le même tri pour toutes les listes d'enseignements : calendrier, Enseignants/Enseignements, ajout d'un cours, Affectations), recherche sans accents et à
  plusieurs mots (`filterTeachings`), utilisable au clavier (Échap ferme et rend le focus). Au
  changement d'année, il garde l'enseignement s'il est dans la nouvelle liste, sinon prend le
  premier ; une année sans enseignement vide la grille (`teachingToShow`, événement
  `teachingSelected` à `null`). La réponse d'une année quittée pendant le chargement est ignorée.
- Gestes du calendrier prévisionnel (administrateur seulement, rien pour les lecteurs) :
  - **Ajouter** : un clic dans la zone vide d'une case, la touche Entrée sur la case ou le clic droit
    (« Ajouter un créneau ici ») ouvre la fenêtre d'ajout (`AddCalendarPopup.vue`) sur cette case :
    le type de cours, le groupe et la semaine en viennent. Le clic droit sur un créneau propose aussi
    « Ajouter un créneau ici ». Quand le calendrier est modifiable, chaque colonne garde au bout de ses
    cases une bande vide où cliquer, même pour une case pleine : 48 px pour un TD ou un TP, 32 px pour
    un CM (`columnWidth.ts`, utilisé par la case et par l'en-tête, qui compte aussi l'étiquette du
    public et, pour TD et TP, l'écart qui les précède : `headerWidth` ; chaque bandeau s'arrête au
    bord de ses cases). Le cadre « + » du survol occupe la place libre
    de la case affichée. Le corps de `POST /slots` est construit par `slotPayload.ts`
    (`buildSlotPayload`), partagé avec la copie.
  - **Répéter** (fenêtre d'ajout) : la même saisie jusqu'à une semaine choisie, et pour d'autres
    publics du même type et de la même promotion (les groupes de TD, ou tous les sous-groupes ; un CM
    ne vise que sa promotion). Les cases visées viennent de `repeatTargets.ts` ; une semaine qui ne
    contient pas le public est sautée. L'écran envoie un `POST /slots` par créneau, dans l'ordre, sans
    route groupée : si l'un échoue, ceux déjà créés restent et le message le dit, avec le refus de
    l'API (capacité horaire de la semaine dépassée, par exemple). Le message propose
    « Annuler » (un `DELETE /slots/:id` par créneau créé) dès que plusieurs créneaux ont été ajoutés,
    ou dès qu'un seul l'a été avant un échec. Si le premier créneau est refusé, rien n'est créé : la
    fenêtre reste ouverte et affiche le message de l'API au-dessus du bouton. Pendant l'envoi, le bouton est désactivé et affiche
    « Ajout… n/N » : un second clic ou Entrée ne relance pas le lot.
  - **Dupliquer** : glisser un créneau sur une case du même type (la sienne comprise), ou clic droit
    sur le créneau puis « Dupliquer dans cette case ». C'est un `POST /slots` avec les mêmes heures,
    enseignants et indicateurs (`copySlotPayload`), pas la route `/timetable-entries/:id/duplicate`,
    qui ne concerne que les cours de l'EDT. `UndoToast.vue` propose « Annuler » (un `DELETE
/slots/:id`) pendant 6 secondes. Le créneau glissé est gardé dans `stores/calendar.ts`
    (`draggedSlot`), pas dans `dataTransfer` : c'est ce qui permet aux autres cases de savoir si elles
    peuvent le recevoir pendant le glisser.
  - **Choisir les enseignants** : dans la fenêtre d'ajout seulement, plus rien au-dessus du tableau
    (le volet d'enseignants et le glisser d'un enseignant sur une case n'existent plus).
    `TeacherSearchSelect.vue` cherche par nom ou initiales, sans accents (`teacherPicker.ts`), et
    propose en pastilles les trois derniers enseignants choisis (`recentTeacherIds` du store, gardés
    le temps de la session de navigation, pas en base).
  - Ces gestes sont dans `useCellActions.ts`, commun aux deux dispositions ci-dessous.
  - Le menu du clic droit (`CalendarContextMenu.vue`), la fenêtre d'ajout et le message sont ouverts par des
    cases et des créneaux éloignés d'eux : leur état passe par `stores/calendar.ts` et la copie par
    `calendarActions.ts` (fournie par `CalendarTable.vue`, qui connaît l'enseignement affiché).

## Règles et invariants

- Ajout à la main : `POST /weeks/:weekId/timetable-entries` ; déplacement possible :
  `GET /weeks/:weekId/placement-options` ; vérification d'un créneau :
  `POST /slots/check-availability`. Dans la fenêtre de modification d'un cours placé, un enseignant
  ou une salle occupé(e) à cet horaire est listé(e) grisé(e) (« Occupé » / « Occupée ») et ne peut
  pas être assigné(e) : la fenêtre revérifie avant d'enregistrer, et l'API refuse de toute façon
  (`… a déjà un cours à ce moment`). Une **salle** l'est aussi quand une de ses **indisponibilités
  strictes** recouvre l'horaire, du début à la fin du cours (`allBusyRoomIds` de la vérification, lecture
  des règles par `toUnavailableRanges` comme le contrôle de placement) ; les plages seulement souhaitées
  (flexibles) ne grisent rien. La liste dit **la vraie cause** de chaque salle grisée
  (`roomStatuses` de la réponse, type `RoomBusyStatus`) : « Occupée : G1 » (le groupe, sous-groupe ou
  promotion du cours qui la prend) ou « Indisponible : motif » (motif saisi sur l'indisponibilité) ; sans
  détail connu, « Occupée » / « Indisponible » seuls. Jamais les deux : l'indisponibilité prime. `endTime` de cette vérification est en minutes d'horloge
  (`endTimeFor`, `busyTeachers.ts`).
- Les journées vont de 8 h à 19 h 30, **le samedi de 8 h à 13 h**, et les créneaux se calent sur
  30 minutes (constantes `OPENING_TIME`, `WEEKDAY_CLOSING_TIME`, `SATURDAY_CLOSING_TIME` de
  `packages/shared/src/common.ts`, reprises par le solveur). L'API refuse une durée qui n'est pas un
  multiple de 30 min, pour un créneau prévisionnel comme pour un cours placé.
  Côté front, les fenêtres d'ajout et de modification ne laissent pas le navigateur valider le
  champ (`novalidate`, son message était incompréhensible) : `features/calendar/durationError.ts`
  (`minutesError`, `hoursError`) dit ce qui ne va pas et propose les deux valeurs valables voisines.
- **Pause déjeuner** (#232) : réglée par année, une durée dans une fenêtre (`Year.lunchStartTime`,
  `lunchEndTime`, `lunchMinutes` ; par défaut 1 h entre 12:00 et 14:00), modifiable par
  `PATCH /years/:yearId`. Du lundi au vendredi, les étudiants de chaque public et chaque enseignant
  gardent au moins cette durée libre d'affilée dans la fenêtre ; le samedi n'en a pas. L'API
  (`keepsLunchBreak` dans `findViolations`) et le solveur (`contraintes.pause_dejeuner`) appliquent
  la même règle avec les mêmes valeurs (`repository.load_lunch_break`). Les cours déjà placés ne sont
  pas déplacés quand elle change. Pas encore de saisie dans le front.
- Les trois fenêtres de cours (ajout à l'EDT, ajout et modification d'un créneau) partagent
  `features/calendar/RemovableChips.vue` : les enseignants et salles choisis en pastilles, chacune
  avec sa croix « Retirer … ». Choisir un enseignant ou une salle dans la liste l'ajoute aussitôt :
  il n'y a plus de bouton « Ajouter ». Pied de la modification comme la maquette : « Supprimer » à gauche,
  « Enregistrer » à droite (vert au prévisionnel, rose à l'EDT, précédé d'« Annuler »).
  « Mettre en attente » n'apparaît que pour un cours posé dans la grille (`isPlaced`).
- **Import du prévisionnel en CSV** (`POST /years/:yearId/slots/csv`, ADMIN, fichier dans le champ
  `file`) : remplace les créneaux des semaines présentes dans le fichier, et seulement celles-là ;
  crée les semaines et les matières manquantes (code Apogée provisoire `XXX_…`, que le front demande
  aussitôt de corriger). Refusé (409) si l'une de ces semaines est réalisée (voir « Semaine
  réalisée »). Le bouton « CSV » avec une icône d'import (infobulle « Importer le prévisionnel en CSV », `layouts/AdminLayout.vue`)
  n'est affiché qu'aux administrateurs. Les cours écartés par la capacité horaire d'une semaine
  (règle plus bas) sont renvoyés dans `skippedSlots` et listés par une bande à la fin de l'import.
  **Public d'une ligne** (`calendar/csv-audience.ts`, fonction pure testée) : `annee` = rang de la
  promotion parmi celles de l'année triées par nom (tri naturel, BUT2 avant BUT10). Le code `groupe` :
  `0` = promotion entière ; 2 chiffres `AG` = groupe n°G ; 3 chiffres `AGS` = groupe n°G, sous-groupe
  n°S (1 = A, 2 = B). Un CM vise toujours la promotion ; un TP à 2 chiffres vise le 1er sous-groupe du
  groupe. Le groupe est cherché par son nom dans cette promotion (`G<G>` ou `<G>`, hors archivés),
  sinon par sa position (G-ième groupe non archivé, tri naturel) ; le sous-groupe de même
  (`<groupe><lettre>` ou `<lettre>`, sinon position). Promotion, groupe ou sous-groupe introuvable,
  ou code invalide : la ligne **n'est pas importée** (jamais rabattue sur la promotion), elle est
  dans `skippedSlots` avec sa raison. Dans une semaine, `skippedSlots` liste d'abord les écartés pour
  capacité, puis ceux au public introuvable, chacun dans l'ordre du fichier.
- **Erreurs de l'API dans les fenêtres** : l'ajout d'un créneau (`AddCalendarPopup.vue`) affiche
  `errorMessage(error)` dans une zone `role="alert"` au-dessus du bouton, pas près des enseignants ;
  la duplication (`EditCalendarPopup.vue`) affiche le message de l'API, ou un message générique si le
  serveur n'a pas répondu.
- Il n'y a **pas de contrainte de double réservation en base** : c'est l'API (et le solveur) qui
  contrôlent conflits et horaires. Toute modification d'un cours placé doit repasser par ces contrôles.
- `PATCH /timetable-entries/:id` revérifie le placement dès qu'il change le jour, l'heure, la durée,
  les enseignants, les salles ou le public, **avec les valeurs envoyées** et non celles en base.
  Le public se change en envoyant `groupId` et `subgroupId` (un seul des deux, ou les deux à `null`
  pour la promotion entière) ; il doit être de la promotion du cours, qui ne change pas, et convenir à
  son type (voir plus bas). Cocher « évaluation » revérifie aussi le placement depuis #279 (voir
  plus bas, tiers temps) : seule une modification qui ne touche à rien de tout ça n'est pas revérifiée.
  Un refus répond 400 avec une phrase
  par règle enfreinte dans `details` ; `placement-options` donne la même liste dans `reasons`. Les deux
  viennent de `findViolations` (`timetable/placement-rules.ts`) : une règle s'ajoute à la liste `RULES`,
  à sa place dans l'ordre. Un public, un enseignant ou une salle déjà pris nomme le cours qui gêne
  (« G1A a déjà R1.10 Anglais (TP, Jean Petit) de 08:00 à 10:00. », `overlapViolations`), une phrase par
  cours, et un cours n'est nommé qu'une fois. Les cours de la semaine portent pour cela leur intitulé,
  leur type, leur public et leurs enseignants (`label`, chargé par `placement-context.service.ts`).
- `POST /weeks/:weekId/timetable-entries` passe par les mêmes contrôles (`assertPlacementAllowed`)
  quand le cours est créé directement dans la grille, avec les enseignants et salles envoyés ; un
  cours créé en attente n'est pas vérifié. Le corps d'un ajout n'a pas de `force` : une règle qu'on
  peut passer outre (indisponibilité d'un enseignant) refuse donc le cours (400), au lieu de demander
  confirmation (409) comme `PATCH`.
- Le type d'un cours fixe son public, comme pour un créneau prévisionnel : un CM vise toute la
  promotion, un TD un groupe, un TP un sous-groupe, une SAE n'importe quel public. La règle
  s'applique à l'ajout et au changement de public d'un cours (`assertAudienceMatchesType`), et le
  groupe ou le sous-groupe doit appartenir à la promotion du cours (`resolveAudience`). L'API refuse
  le reste en 400 ; les fenêtres d'ajout (`AddSlotPopup.vue`) et de modification
  (`EditCalendarPopup.vue`) ne proposent que les publics permis par le type.
- Seules les indisponibilités `STRICT` bloquent un placement ; les `FLEXIBLE` sont des souhaits.
- Dupliquer un cours (`POST /timetable-entries/:id/duplicate`, EDT seulement) crée une copie dans
  la même semaine, **en attente** et **non verrouillée**, avec le même public, les mêmes salles et
  enseignants. Elle n'a pas de `slotId` (unique) : elle n'est rattachée à aucun créneau prévisionnel,
  donc si l'original n'a pas d'enseignant à lui, la copie reprend ceux de son créneau (et le
  remplaçant) comme enseignants directs.
  Aucun contrôle de placement n'est fait, puisqu'elle n'est pas posée.
- **Report vers une autre semaine** (`POST /timetable-entries/:id/postpone`, ADMIN, corps `{ weekId }`) :
  seul un cours **en attente** est reportable. Une copie, en attente aussi (même logique que
  `duplicate`), est créée dans la semaine cible, de n'importe quelle semaine de l'année sauf celle du
  cours. L'original reste en place comme **référence** : `postponedToId` pointe vers la copie, et la
  référence est gelée (`PATCH` et `DELETE` répondent 409) tant que la copie existe. Supprimer la copie
  remet `postponedToId` à vide (`ON DELETE SET NULL`) et dégèle la référence. Pas de report de report :
  une copie, ou une référence déjà reportée, est refusée (409). Une copie garde les informations de son
  original : seuls son placement (jour, heure) et ses salles se modifient ; changer son public, ses
  enseignants, sa durée ou sa nature (évaluation, autonomie, neutralisé, remplacé) répond 409
  (renvoyer les valeurs actuelles est accepté). L'écran de modification grise ces champs. Chaque cours renvoie `postponement`
  (`role` `REFERENCE` ou `COPY`, et l'autre cours : `entryId`, `weekId`, `weekName`). La référence ne
  compte ni dans `waiting-counts`, ni dans les statistiques et heures dues (seule la copie compte), et
  le solveur l'ignore (`load_courses`) ; `writer.write_timetable` ne supprime ni la référence ni la copie.
- **Casser un TD en TP** (`POST /timetable-entries/:id/split`, ADMIN, `splitToTp` dans
  `timetable.service.ts` ; bouton « Casser en TP » de `EditCalendarPopup.vue`, EDT seulement) : un
  TD **en autonomie**, **sans enseignant** (ni à lui, ni sur son créneau, ni remplaçant), qui vise un
  groupe d'au moins **deux sous-groupes actifs** (les archivés ne comptent pas, ni pour l'API ni
  pour le bouton), devient un TP par sous-groupe, dans l'ordre de leurs noms. Le premier TP reprend
  le cours lui-même : son créneau prévisionnel (`slotId`), sa place dans la grille, ses salles, son
  verrou. Les suivants sont créés **en attente**, sans créneau à eux, non verrouillés. Tous portent
  `splitFromSlotId`, le créneau prévisionnel du TD, qui, lui, reste un TD de groupe. Refus : 400 si
  ce n'est pas un TD, une évaluation, un TD non autonome ou avec enseignant, un public autre qu'un
  groupe, moins de deux sous-groupes actifs ; 409 pour une référence ou une copie de report, comme
  pour une semaine réalisée. Écrit sous `withWeekLock` : le premier TP garde sa place avec un public
  plus petit, aucun contrôle de placement n'est donc refait. Une génération qui suit ne recrée pas
  le TD et ne double aucun TP (voir `docs/axes/solveur.md`, « TD découpé en TP »). Un TD sans
  créneau (ajouté à la main) se casse aussi : ses TP n'ont alors pas de `splitFromSlotId`.
- **Seule l'indisponibilité d'un enseignant peut être forcée** (règle `forceable` dans
  `findViolations`) : l'API répond 409 « Placement à confirmer », le front affiche
  `ConfirmViolationsPopup` puis renvoie avec `force: true` (`composables/useConfirmPlacement.ts`).
  Les grilles laissent déposer un cours sur une case `forceable` de `placement-options`. Toutes les
  autres règles (ouverture, pause, chevauchements, salle indisponible) restent des refus.
- `/years/:yearId/teacher-hours` (réservé à `ADMIN` et `SUPERVISOR`) rend les cours bruts ; c'est
  le front (`pages/statsExport.ts`) qui les additionne pour l'export CSV des heures dues.
- **Service des enseignants** (`GET /years/:yearId/service`, #384) : `ADMIN` et `SUPERVISOR` voient tout
  le monde (`scope: 'all'`) ; un `VIEWER` enseignant de l'année ne reçoit que lui-même (`scope: 'self'`),
  un `VIEWER` qui ne l'est pas reçoit 403 (#389). Réponse jamais gardée par le navigateur (`/service`
  dans `common/http/cache-control.interceptor.ts`), puisqu'elle dépend de la personne connectée. Calcul
  dans `stats/year-service.ts` (fonction pure, testée). Seuls les cours **placés** comptent (un cours
  en attente n'a pas de jour) ; un cours sans enseignant à lui prend ceux de son créneau et le
  remplaçant, comme l'EDT ; un cours partagé compte en entier pour chacun. Équivalence TD :
  constante `SERVICE_EQUIVALENCE` de `packages/shared/src/service.ts`, règle validée par l'équipe
  (#383) : CM × 1,5, TD × 1, TP et SAÉ × 2/3. Service dû : celui de la **catégorie de personnel**
  (table réglable, voir `docs/axes/referentiels.md`) plus les **ajustements** non supprimés de la
  personne (`dueHoursOf`) ; `null` sans catégorie à heures dues ni ajustement. La réponse porte la
  catégorie et les ajustements (supprimés compris), affichés dans le récapitulatif.
  L'export CSV utilise les mêmes coefficients. `?teachingId=` ne garde qu'une ressource, mais l'avancement porte sur tout le service.
- Disponibilités : toujours passer par `apps/api/src/common/availability.ts`, ne pas recalculer
  les plages à la main.
- **Tiers temps d'une évaluation** (#279, #477) : un tiers de temps en plus que la durée normale.
  Chaque créneau et chaque cours portent `isExtraTimeIncluded` : **compris** (vrai, valeur par
  défaut d'une nouvelle évaluation, bouton « Inclus ») si `durationMinutes` est la durée des
  étudiants qui ont le tiers temps, les autres finissant aux trois quarts (à la minute inférieure :
  1 h 30 donne 1 h 07) ; **ajouté** (faux, « Exclu ») si `durationMinutes` est la durée normale et
  le tiers temps s'y ajoute (1 h 30 donne 2 h). Les heures comptées aux enseignants (service,
  volumes) restent `durationMinutes` : un tiers temps ajouté n'y compte pas. La migration a passé les évaluations déjà saisies à « ajouté », le
  comportement d'avant : leur réservation n'a pas changé. `extraTimeMinutes` garde le tiers temps
  (le temps en plus) saisi à la main, `null` s'il est calculé. Tous les calculs sont dans
  `packages/shared/src/tiersTemps.ts` (`dureeReservee`, `dureeSansTiersTemps`,
  `dureeAvecTiersTemps`, `erreurTiersTemps`), utilisés par l'API et le front. L'API refuse (400) un
  tiers temps compris aussi long que l'évaluation, ou ajouté plus long qu'elle, et revérifie la
  saisie quand la durée change (`common/tiers-temps.ts`). **L'EDT placé** réserve la durée saisie
  pour un tiers temps compris, et la durée avec tiers temps arrondie au multiple de 30 supérieur pour
  un tiers temps ajouté (`findViolations` dans `placement-rules.ts`, et les autres cours de la semaine dans
  `placement-context.service.ts`), et la génération réserve la même durée
  (`solver/models/tiers_temps.py`) ; changer le tiers temps d'un cours posé revérifie son placement. Dans les grilles
  (`TimetableGrid.vue`, `HorizontalTimetableGrid.vue`, repères calculés par
  `features/timetable/tiersTempsMarks.ts`), un repère en pointillés marque la fin pour les étudiants
  sans tiers temps et le texte donne l'heure de fin du tiers temps (sur la même ligne que le résumé
  dans la vue horizontale, dont une carte de sous-groupe ne fait que 23 px de haut ; à 12 px dans
  les deux vues). La génération recopie les deux champs du créneau sur le cours
  (`solver/writer.py`) ; le solveur, lui, ne tient pas compte du tiers temps (non vérifié en
  détail). Les conflits d'horaire du **calendrier prévisionnel** (`checkAvailability`,
  `calendar-availability.service.ts`) n'en tiennent pas compte et restent un avertissement, pas un
  refus. Seule la capacité horaire de la semaine (ci-dessous) compte le tiers temps et refuse au
  prévisionnel. Le choix
  se fait dans les trois fenêtres d'ajout et de modification (`features/calendar/ExtraTimeField.vue` :
  deux boutons, puis la durée qui en découle, calculée et seulement affichée : sans tiers temps en
  Inclus, avec tiers temps en Exclu). L'API accepte encore `extraTimeMinutes` (tiers temps saisi à
  la main) ; la fenêtre ne permet plus d'en saisir, mais montre une valeur déjà enregistrée avec
  « Revenir au calcul ».
- **Évaluations dans le prévisionnel** (#476) : une carte d'évaluation prend le rose de l'EDT
  (`courseBackground` avec `isEvaluation`, comme les grilles) à la place de la couleur de son type,
  avec une pastille « +⅓ » quand le tiers temps s'ajoute à la durée (l'EDT réserve alors plus que
  les heures écrites) ; son infobulle donne les durées (`extraTimeSummary`,
  `features/calendar/extraTime.ts`). Une légende
  au-dessus du tableau (`CalendarTable.vue`) explique le rose et la pastille.
- **Capacité horaire d'une semaine au prévisionnel** : un créneau est refusé (400) s'il fait
  dépasser à un sous-groupe la capacité de sa semaine. Heures d'un sous-groupe = ses créneaux, ceux
  de son groupe et ceux de sa promotion, tous enseignements confondus ; un créneau neutralisé ne
  compte pas, une évaluation compte sa durée réservée (`dureeReservee`, comme l'EDT : sa durée si
  le tiers temps est compris, la durée avec tiers temps arrondie s'il est ajouté). Capacité =
  `weeklyCapacityMinutes(Year.lunchMinutes)` (`packages/shared/src/common.ts`) : cinq journées
  moins la pause déjeuner, plus le samedi matin, soit 57 h 30 avec les valeurs par défaut. Seuls
  les groupes et sous-groupes non archivés comptent ; un groupe sans sous-groupe actif est contrôlé
  lui-même, une promotion sans groupe actif aussi. Calcul pur dans
  `calendar/weekly-capacity.ts` (testé), lectures en base dans `weekly-capacity-context.ts`. `POST /slots` et `PATCH /slots/:id` contrôlent et
  écrivent sous `withWeekLock` ; `PATCH` ne contrôle que si la durée comptée du créneau augmente
  (durée, neutralisation retirée, évaluation cochée, tiers temps ajouté ou allongé), et seuls les publics qui suivent le créneau
  sont contrôlés. L'import CSV (`provisional-csv-import.service.ts`) ne refuse rien : semaine par semaine, il part des créneaux
  qui restent après la purge (enseignements d'une autre année), ajoute ceux du fichier dans son
  ordre et écarte celui qui ferait dépasser un public qui le suit (`selectSlotsWithinCapacity`) ;
  les suivants sont quand même essayés. La réponse liste les écartés dans `skippedSlots`, et le
  front les affiche dans une bande d'avertissement (`CsvImportReport.vue`) : sa liste fait au plus
  288 px (`max-h-72`) et défile au-delà, le bouton « Réduire » la replie (un nouvel import la
  rouvre), une croix la ferme. Le message nomme le public, les heures prévues et le maximum
  (« 58 h 30 », « 57 h 30 »). Ne pas confondre avec `WEEKLY_CAPACITY_HOURS` du seed (50 h, sans
  samedi), qui ne sert qu'au bilan du jeu d'essai.
- **Cours sur plusieurs salles** (jumelage, évaluation répartie faute de capacité examen, #272) :
  un seul `TimetableEntry` avec plusieurs salles, jamais deux cours. Les grilles
  (`TimetableGrid.vue`, `HorizontalTimetableGrid.vue`) l'affichent en **un seul bloc**, sur tout
  son public, avec ses salles à la suite (« R50, 108 », le champ `salle` du cours). Le dessiner en
  une partie par salle faisait passer un TD de groupe pour deux TP de sous-groupes (#485).
- **Enseignant absent après coup** : enregistrer une indisponibilité ne déplace aucun cours posé. Un
  bandeau de l'EDT liste pour l'administrateur ceux de la semaine placés sur une indisponibilité
  stricte d'un de leurs enseignants (`GET /weeks/:weekId/absent-teachers`, `absent-teachers.ts`). Un
  cours posé malgré l'avertissement y figure aussi. Rien sur une semaine réalisée.
- **Cours en attente** : un `TimetableEntry` sans jour ni heure. S'il vient d'un refus de la
  génération, `unplacedReason` en donne le motif ; il est effacé dès que le cours est posé. Le
  sélecteur de public affiche leur nombre (`GET /weeks/:weekId/waiting-counts`) : chaque bouton
  compte les cours que la zone d'attente montre quand on le choisit (une promotion, tous ses cours ;
  un groupe, les siens, ceux de ses sous-groupes et ceux de la promotion ; un sous-groupe, les siens,
  ceux de son groupe et ceux de la promotion ; `waiting-counts.ts`). Un CM compte donc sur tous les
  boutons de sa promotion. Chaque carte de la zone d'attente donne la durée du cours
  (`courseDuration.ts`), et pour une évaluation la durée avec tiers temps : « 2 h (2 h 40 avec tiers
  temps) ».
- **Glisser un cours dans la grille** (`useTimetableGrid.ts`, commun aux deux grilles) : les zones
  vertes (et orange, après confirmation) montrent toute la place que le cours peut prendre, du
  premier début possible à la fin du cours posé au dernier (`footprintRanges`, `slotZones.ts`). Le
  cours est tenu par son milieu et se cale sur le début possible le plus proche, jusqu'à 1 h hors de
  sa place (`snapStart`, `dropSnap.ts`) ; le fantôme dit où il tombera (« Mardi 17:30 – 19:30 »).
  Lâché là où il ne peut pas aller, il ne bouge pas (un cours de la grille revient à sa place, un
  cours en attente y reste) et un message monte en bas de l'écran avec chaque règle enfreinte
  (`placementRefusal.ts`, `PlacementRefusalToast.vue`, 10 s, croix ou Échap). Un refus de l'API au
  dépôt passe par le même message.
- **Copie reportée dans la grille** : une étiquette violette avec la semaine d'origine (« S2 »,
  `postponedFromWeek`, icône seule en vue compacte et sur une carte courte) et « Reporté depuis S2 »
  dans l'infobulle. L'export PDF ne l'imprime pas.
- **Panneau après une génération** (`features/timetable/GenerationReport.vue`, lignes calculées par
  `generationReport.ts`, fonction pure testée) : un seul panneau ambre, même quand aucun cours n'est
  placé (plus de bouton « Réessayer » : on relance par « Générer l'EDT » ou « Placer les cours en
  attente/absents »). Les erreurs qui ne visent pas un cours (promotion en échec, solveur absent,
  délai dépassé, sélection) sont en tête ; puis une ligne par cours non placé, reliée à sa carte de la
  zone d'attente par `slotId` (repris par `toLegacyEdtEvent` en `slot_id`) et nommée comme elle
  (intitulé, type, public, trigrammes). Le menu « Agir » ne propose que ce qui marche pour cette carte :
  modifier (pas une référence gelée), la montrer (ouvre le mode édition si besoin, fait défiler et la
  met en évidence 1,5 s), la reporter (focus sur son sélecteur « Reporter à la semaine… »). Sans carte
  (autre public affiché, cours déjà placé), le bouton est inactif et une infobulle dit pourquoi. Le
  bilan du solveur (statut, durée, score par préférence) reste un bloc à part.
- Lisibilité des grilles de l'EDT : texte des cartes à 12 px (11 px en vue compacte ; l'export PDF garde
  ses tailles), en `#0f172a` pour rester lisible sur toutes les couleurs de cours. Une évaluation prend
  `themeColors.course.evaluation` (rose fluo `#ff10f0`, contraste testé dans `css/theme.spec.ts`) à la place de
  la couleur du type. Les couleurs des types sont les mêmes dans les grilles, la zone d'attente et le
  prévisionnel (`composables/useCourseTypeColors.ts`, voir `docs/axes/front.md`). Les crayons « Modifier le créneau » des grilles et du calendrier font 24 px,
  sont nommés, apparaissent au survol, au focus clavier, et toujours sur écran tactile.
- Vue compacte de l'EDT : plus serrée en hauteur et en largeur. Dans la vue verticale (un groupe),
  les jours prennent une largeur fixe et étroite au lieu de s'étirer (`buildGridTemplateColumns`,
  `gridColumns.ts`). Dans la vue horizontale, la hauteur d'un jour grandit avec le nombre de
  lignes de groupes (`dayRowHeight` : 20 px par ligne en compact, 24 px sinon). Sans choix, l'EDT
  s'ouvre sur la première promotion entière.

- **Prévu / EDT** (comparaison d'une semaine) : bouton de l'en-tête de l'EDT et panneau à droite de
  la grille, pour l'administrateur et le responsable (pas le lecteur, pas la vue enseignant). Il
  compare les créneaux de la semaine (`GET /weeks/:weekId/slots`) et les cours de la promotion du
  public affiché (`GET /timetable-entries?weekId=&promotionId=`), reliés par `slotId`, sans route
  dédiée ; calcul dans `features/timetable/weekComparison.ts` (fonction pure, testée). Une case
  (ressource × public) compte les heures placées sur les heures prévues. Manque : créneau sans
  cours, ou cours en attente. Reporté (référence) : compte comme fait. Modifié : durée, public,
  enseignants (ceux du créneau et son remplaçant) ou nature différents. En plus : cours sans
  créneau (ajout à la main, copie, copie reçue d'un report). Un créneau neutralisé et son cours ne
  comptent pas. **Un écart est un avertissement, jamais un blocage** : rien n'empêche d'enregistrer
  ni de générer. Recalculé à chaque rechargement des cours de la semaine.
- **Import CSV du prévisionnel** (`POST /years/:yearId/slots/csv`, ADMIN, `provisional-csv.ts`) :
  point-virgule si l'en-tête en contient un, tabulation sinon ; dix colonnes (nom, prénom, -, année,
  semaine, matière, heures CM, TD, TP, groupe). Une colonne vide compte, même en tête de ligne :
  les lignes ne sont rognées qu'une fois découpées.
- **Semaine affichée** (`features/timetable/currentWeek.ts`, fonctions pures testées) : l'EDT
  s'ouvre sur la semaine de `?semaine=N` dans l'adresse si elle existe, sinon sur la semaine en
  cours : celle qui contient la date du jour, ou la suivante pendant des vacances ou un dimanche
  (une semaine va du lundi au samedi). Avant la rentrée, après la dernière semaine ou sans dates
  (année sans date de rentrée), c'est S1. Changer de semaine écrit `?semaine=N` (sans entrée
  d'historique) ; changer d'année applique la même règle et retire le paramètre. La vue
  « Mon emploi du temps » reste sur la semaine affichée, même si l'enseignant n'y a pas cours.
- **Sélecteur de semaine** (`features/timetable/WeekPicker.vue`, recherche et lignes dans
  `weekPicker.ts`) : chevrons, et le libellé ouvre la liste des semaines (mois en intertitres,
  vacances actives de `GET /years/:yearId/holidays` entre deux semaines sautées). Recherche par nom
  (« S12 », « 12 »), date (« 12/03 », « 12 mars », avec ou sans année : une date de vacances donne
  la semaine de reprise) ou mois. « Cette semaine » n'existe que dans ce panneau. Repères :
  `GET /years/:yearId/week-entry-counts?promotionId=` (promotion du public affiché, relu à chaque
  ouverture) ; vert si des cours sont posés, orange s'il en reste en attente. Une référence
  reportée ne compte ni posée ni en attente. En vue enseignant, les repères viennent de
  `active-weeks`.

## Semaine réalisée

`Week.isCompleted` (`weeks.is_completed`, faux par défaut) marque une semaine comme **réalisée**. Seul un
ADMIN la bascule (`PATCH /weeks/:weekId`), à volonté : aucun verrou définitif pour l'instant.

- **Tant qu'elle est réalisée, l'emploi du temps de la semaine ne se modifie plus** : ajout,
  modification, déplacement, duplication, découpage en TP, suppression et report d'un cours (depuis
  ou vers elle), et génération répondent **409** (`assertWeekNotCompleted`,
  `common/week-completion.ts`, message `WEEK_COMPLETED_MESSAGE`). Les lectures et les disponibilités ne sont pas concernées. Le worker du
  solveur refuse aussi une demande déposée avant le marquage.
- **Le prévisionnel de la semaine est figé en partie** : le cours placé d'un créneau est supprimé avec
  lui (`TimetableEntry.slot` en `onDelete: Cascade`). `PATCH` et `DELETE /slots/:id` d'un créneau de la
  semaine répondent donc 409 (même message, `calendar.service.ts`), et l'import CSV du prévisionnel
  est refusé (409, avant toute écriture) quand le fichier contient une semaine réalisée, qu'il nomme
  (`provisional-csv-import.service.ts`). Ajouter un créneau (`POST /slots`) et vérifier un horaire
  restent permis.
- **L'export des heures dues ne compte que les semaines réalisées** (`GET /years/:yearId/teacher-hours`,
  même quand une semaine non réalisée est demandée). La page Service et les statistiques gardent toutes
  les semaines.
- Front (page Emploi du temps) : bouton « Marquer la semaine réalisée » / « Rouvrir la semaine » (ADMIN),
  badge « Semaine réalisée », édition et boutons de génération désactivés.

## Pièges connus

- Un changement du modèle d'un créneau ou d'un cours placé se répercute à quatre endroits :
  schéma Prisma, schémas Zod partagés, `services/adapters.ts` du front, et `solver/repository.py` /
  `solver/writer.py` (le worker lit et écrit PostgreSQL directement).
- Le corps des requêtes est en **camelCase** : Zod ignore les clés inconnues, donc un corps en
  snake_case répond 200 sans rien écrire (bug déjà rencontré).

## Suivi

Jalon « Calendrier et EDT » ; `gh issue list --label back --label front`.
