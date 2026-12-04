# Axe Solveur (génération des emplois du temps)

> Dernière vérification : 2026-12-03 (`main` à 0c3a063). Mettre à jour cette ligne à chaque relecture.

Détail d'exploitation : `solver/README.md`. Ce fichier donne le plan d'ensemble et les règles de
travail.

## Fonctionnement

Le solveur **n'est pas un service web** : aucune requête, aucun port exposé.

1. `POST /generations` (réservé à `ADMIN`) écrit une ligne dans la table `generations` (semaine,
   promotion, contraintes) et répond 202.
2. Le worker (`solver/worker.py`) prend la plus ancienne demande `PENDING`, la passe `RUNNING`, lit
   PostgreSQL (`repository.py`), résout (`generation.py` → `do_generation`, étapes dans
   `orchestration/`), écrit les cours placés (`writer.py`) et marque la demande `DONE` ou `FAILED`.
3. L'écran relit la demande (`GET /generations/:id`) pour suivre l'avancement. Elle ne donne que
   son statut et ses heures (`startedAt`, `finishedAt`) : aucune étape ni pourcentage du solveur.

### Annuler une génération

Les demandes d'un même clic sur « Générer » partagent un **lancement** (`batch_id`, envoyé par l'écran,
créé par l'API sinon). `POST /generations/batches/:batchId/cancel` (ADMIN) les annule ensemble et
**remet l'emploi du temps comme avant le clic**, y compris pour les promotions déjà terminées : les
anciens cours des autres promotions, que le solveur avait ignorés, restent ainsi sans conflit.

- Worker : pendant le calcul, `orchestration/arret.py` relit l'état chaque seconde et arrête CP-SAT.
  Avant d'écrire, il verrouille la demande (`annulation.lock_if_running`) : annulée, rien n'est écrit.
  L'écriture garde dans la même transaction `generations.snapshot` : les cours remplaçables (ni
  verrouillés, ni référence ou copie d'un report) et les identifiants des cours créés. `finish`
  n'écrase jamais l'état `cancelled`.
- API (`generation-cancel.service.ts`, `generation-snapshot.ts`) : sous le verrou de la semaine et des
  lignes du lancement, retire les cours créés, recrée les anciens avec les **mêmes identifiants**, passe
  les demandes à `CANCELLED` et efface les copies. Les cours ajoutés à la main entre-temps restent ;
  une retouche à la main d'un cours remplaçable pendant la génération est, elle, effacée. Refus (409)
  si plus aucune demande n'attend ni ne tourne, ou si la semaine est réalisée.
- Écran : bouton « Annuler la génération » dans le panneau de progression (une fois toutes les
  demandes déposées) et dans l'en-tête quand une génération tourne sur le serveur (page rechargée).

L'écran de génération dépose une demande par promotion, **l'une après l'autre** dans l'ordre des
promotions renvoyé par l'API (par nom : A1, A2, A3), et suit ensuite leur avancement en parallèle
(`performGeneration`, `pages/TimetablePage.vue`). L'ordre compte : une promotion générée occupe des
enseignants et des salles pour les suivantes (`repository.py`), la première a donc le plus de
choix. Cet ordre n'est garanti qu'avec un seul worker, comme dans `docker-compose.yml`.

Invariants :

- Une demande porte sur **une semaine et une promotion** : le worker ne touche qu'aux cours de cette
  promotion, **en une seule transaction**.
- `fromScratch: true` remplace l'emploi du temps de la promotion, sauf les cours verrouillés, les
  reports (référence et copie) et les TP d'un découpage dont l'un est verrouillé
  (`writer.GARDE_EN_REPARTANT_DE_ZERO`) ; `false` conserve tous les cours déjà placés et complète
  autour.
- Un cours qui reste en place (verrouillé, ou déjà placé quand on complète) n'est jamais réécrit :
  il garde son jour, son heure, sa durée, ses salles et ses enseignants réels, lus dans
  `timetable_entries` et non dans le créneau prévisionnel (`solver/planning/verrouillage.py`,
  `repository.py`, `writer.py`).
- Une deuxième demande sur le même couple semaine + promotion, alors qu'une première est en attente
  ou en cours, est refusée (409). Sans worker en marche, une demande reste « en attente ».
- Les cours que le solveur ne sait pas placer sont renvoyés dans `errors` avec un code
  (`TIMEOUT`, `INFEASIBLE`, `HOLIDAY`, `GROUP_CONFLICT`, `TEACHER_CONFLICT`,
  `TEACHER_DAILY_LIMIT`, `TEACHER_CONSECUTIVE_LIMIT`, `ROOM_CONFLICT`, `SOLVER_TIME_LIMIT`,
  `GLOBAL_CONFLICT`, `INDISPO_TEACHER`, `ROOM_TOO_SMALL`, `NOT_SCHEDULED`…) et une explication.
  En cas de délai de calcul dépassé sans solution, les cours reçoivent le code explicite `TIMEOUT`.
  Lorsqu'une solution est produite (`OPTIMAL` ou `FEASIBLE`), `orchestration/diagnostics.py` croise
  les créneaux candidats de chaque cours non placé avec l'EDT réellement généré pour désigner la
  cause précise (occupation du groupe, de l'enseignant, plafond quotidien/consécutif, occupation
  des salles compatibles ou arrêt à la limite de temps), au lieu de renvoyer un « conflit global »
  fondé sur le seul « théoriquement possible ». Il reprend les règles du modèle (samedi fermé à
  13:00, pause déjeuner, suite de cours d'affilée qui passe par le cours), mais pas toutes : les
  heures prévues pour un enseignant sur une ressource et la capacité réunie de salles jumelées n'y
  sont pas vérifiées, un cours bloqué par l'une d'elles sort en `SOLVER_TIME_LIMIT` ou
  `GLOBAL_CONFLICT`.
  Quand l'enseignant d'un cours a plus d'heures à donner que son plafond hebdomadaire (15 h
  chercheur, 20 h vacataire, 35 h personnel), le code est `TEACHER_HOURS_LIMIT` et le motif nomme
  l'enseignant et son plafond (`orchestration/diagnostics.py`) (#347).
  `writer.py` les enregistre aussi **en attente** (cours sans jour ni heure) avec ce motif
  (`unplaced_reason`, sans le préfixe « id (groupe) : ») : ils restent visibles dans la zone
  d'attente après la génération. Un cours déjà en attente ne voit changer que son motif.
- `writer.py` recopie le tiers temps du créneau (`is_extra_time_included`, `extra_time_minutes`)
  sur le cours qu'il crée, avec la durée du créneau. Le modèle, lui, réserve la **durée avec tiers
  temps** d'une évaluation dont le tiers temps s'ajoute : `Cours.duree` vaut cette durée réservée
  (`models/tiers_temps.py`, même règle que `dureeReservee` du paquet partagé), pour le public, les
  enseignants et les salles ; les cours placés des autres promotions occupent aussi leur tiers temps
  (`DUREE_RESERVEE_TE` dans `repository.py`). Seules les heures prévues d'un enseignant sur une
  ressource comptent la durée saisie (`Cours.duree_comptee`). Tests : `tests/test_tiers_temps.py`.
- Chaque génération terminée enregistre son statut CP-SAT (`solver_status` : `OPTIMAL`, `FEASIBLE`,
  `TIMEOUT`, `INFEASIBLE` et `solver_status_label` : « optimal », « meilleur trouvé dans le temps imparti »,
  « aucune solution »), sa durée (`duration_seconds`), la valeur de l'objectif (`objective_value`) et le
  détail des pénalités par préférence active (`preference_scores`), restitués à l'écran dans un bilan dédié.
- **Une génération qui échoue ne supprime rien** : si le solveur est absent, si le délai d'attente de
  l'écran est dépassé, si une promotion échoue ou en cas d'erreur, l'écran relit l'emploi du temps
  enregistré et affiche le motif (`showStoredTimetable` dans `TimetablePage.vue`). Une promotion qui
  échoue n'emporte pas les autres. Il n'existe pas de route qui vide une semaine : ne pas en ajouter
  pour « nettoyer » après un échec, elle effacerait aussi les autres promotions et les cours posés à la main.
- **Les cours des autres promotions occupent leurs enseignants et leurs salles**
  (`load_teacher_unavailabilities`, `load_room_unavailabilities`), sauf ceux d'une promotion qui a
  une demande « à partir de zéro » en attente pour la même semaine (`load_replaced_promotions`) et
  que cette demande n'est pas faite pour garder (`GARDE_EN_REPARTANT_DE_ZERO`) : ils vont être
  effacés, ils ne bloquent pas les promotions générées avant elle. Le worker ne prend une demande qu'une seconde après son dépôt (`CLAIM_DELAY_SECONDS`),
  pour que toutes celles d'un même envoi soient arrivées. Un conflit reste possible dans deux cas
  rares où la promotion remplacée garde ses anciens cours : elle n'a aucun créneau prévisionnel
  cette semaine-là (ou aucune salle n'existe), ou le worker plante pendant l'écriture.

## Où est le code

| Élément                                        | Emplacement                                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| Boucle du worker, lecture, écriture            | `solver/worker.py`, `repository.py`, `writer.py`                        |
| Cœur OR-Tools, point d'entrée                  | `solver/generation.py` (`do_generation`)                                |
| Étapes (variables, contraintes, préférences…)  | `solver/orchestration/`                                                 |
| Optimisation (trous groupes, jours enseignant) | `solver/optimisation/`                                                  |
| Objets manipulés                               | `solver/models/`                                                        |
| Contraintes de salles (jumelage, optimisation) | `solver/salles/`                                                        |
| Règles du planning (verrou, régularité)        | `solver/planning/`                                                      |
| Tests (pytest)                                 | `solver/tests/`                                                         |
| Côté API : demande, statut, historique         | `apps/api/src/modules/generations`, `packages/shared/src/generation.ts` |

## Contraintes et préférences

La liste proposée à l'utilisateur est `GENERATION_CONSTRAINTS` dans `packages/shared/src/generation.ts`.
Ses identifiants (`USE_CONSTRAINT_…`, `USE_PREF_…`) sont **relus tels quels par le solveur** : les
renommer demande de modifier `solver/`. Une contrainte (obligatoire) se distingue d'une préférence
(souhaitable, pénalisée). Les règles « un cours à la fois par salle, par enseignant et par groupe »
sont toujours appliquées et ne se désactivent pas.

Dans la fenêtre de génération (`apps/web/src/features/timetable/ConstraintsModal.vue`), on choisit
d'abord **les promotions à générer**, toutes cochées à chaque ouverture, pour « Générer » comme pour
« Régénérer » : seules les cochées reçoivent une demande, dans l'ordre de la liste
(`promotionsToGenerate`, `generationPromotions.ts`), et les autres gardent leur emploi du temps.
Ensuite, **seules les préférences se cochent** : les contraintes obligatoires (`preference: false`) n'y figurent pas et
sont toujours envoyées activées (`buildConstraintMap`, `generationConstraints.ts`). Les deux
préférences « Même salle pour un enseignant » et « Même salle pour un groupe » sont **incompatibles** :
cocher l'une grise l'autre avec la raison (la génération avec les deux prend un temps démesuré, souvent
sans aboutir ; règle dans `generationConstraints.ts`, `incompatibleConstraints`). Seule la fenêtre
l'impose : l'API et le solveur acceptent encore les deux. Par défaut seule « enseignant » est cochée.

**Éviter les trous** (`USE_PREF_EVITER_TROUS` pour les groupes, `USE_PREF_EVITER_TROUS_ENSEIGNANT`
pour les enseignants, `optimisation/eviter_trous.py`) : pour chaque groupe ou enseignant et chaque
jour, un créneau libre encadré par des cours de la journée est un trou (la pause déjeuner ne compte
pas). Les deux préférences partagent le même calcul (`_trous_par_entite_jour`), appliqué à
`group_time_usage` ou à `teacher_time_usage`. Poids **8** par demi-heure de trou pour un groupe ;
pour un enseignant, **12**, et **25** pour une personne venue de l'extérieur, un vacataire par
exemple (`Enseignant.vient_de_l_exterieur`, `poids_trous`).
Contrainte flexible : un trou imposé par les disponibilités ne bloque jamais le placement.
Une **durée de trou tolérée** se règle dans la fenêtre de génération (`parameters.maxToleratedGapMinutes`,
de 0 à 360 min par pas de 30, 0 par défaut ; `Options.trou_tolere_creneaux`, en créneaux de 30 min) :
seul l'excédent au-delà de cette durée est pénalisé, la pause déjeuner coupant le trou. Elle
s'applique aux trous des groupes comme à ceux des enseignants, et n'est envoyée que si l'une des deux
préférences est cochée (`buildGenerationParameters`, `generationConstraints.ts`). Le bilan des trous
dans les journaux du worker (`analyser_trous_*`) compte encore tous les créneaux de trou, sans la
tolérance.

**Mêmes créneaux que la semaine précédente** (`USE_PREF_SAME_AS_PREVIOUS_WEEK`,
`planning/regularite.py`) : un cours qui avait lieu la semaine précédente (numéro − 1, même année ;
la semaine 1 n'en a pas) garde si possible le même jour et la même heure. Un cours est reconnu d'une
semaine à l'autre par enseignement + type + public. Poids **1** par cours déplacé : la préférence
départage seulement des placements équivalents, sans l'emporter sur les autres (jeudi après-midi
libre, fin de journée…). `repository.load_previous_week_slots` lit l'emploi du temps actuel de la
semaine précédente, cours en attente exclus. Dans la fenêtre des contraintes, la case est grisée en
semaine 1 et quand la semaine précédente n'a aucun cours placé (`features/timetable/previousWeek.ts`,
`timetableService.hasPlacedCourses`).

**CM avant TD et TP** (`USE_PREF_CM_BEFORE_TD_TP`, `optimisation/ordre_cm_td_tp.py`) : pour chaque
ressource (enseignement), assure l'ordre pédagogique en plaçant le cours magistral (CM) avant les
travaux dirigés (TD) et pratiques (TP). Dans la semaine courante, le CM doit se terminer avant ou au
début du TD/TP. Poids **100** par inversion. Contrainte flexible : elle n'empêche jamais de placer un
cours. D'une semaine à l'autre, un TD/TP dont le CM n'a pas encore eu lieu et est prévu plus tard
(`repository.load_future_cm_teachings`) compte comme une inversion dans le bilan, mais cela ne change
pas son placement (la pénalité est la même quel que soit le créneau) : l'ordre entre semaines reste à
faire (#265).

**Évaluations : plages et salles** (#272). Une évaluation (`Cours.est_evaluation`) peut avoir lieu à
n'importe quelle heure : comme tout cours, elle ne chevauche ni la pause déjeuner ni la fin de
journée (`_departs_possibles`, `orchestration/variables.py`), rien de plus. Elle peut aussi se tenir
dans n'importe quelle salle, mais le solveur préfère une salle dont la **capacité examen** suffit
pour l'effectif : **200** par place manquante (`POIDS_CAPACITE_EXAMEN_INSUFFISANTE`,
`manque_capacite_examen`, `salles/optimisation.py`), et le surplus de places se mesure sur la
capacité examen plutôt que normale (`surplus_capacite_salle(..., pour_examen=True)`). Toujours
activée, sans case dans la fenêtre, comme « éviter l'amphi ».

Une évaluation dont l'enseignement ne demande qu'une salle peut aussi être **répartie sur deux
salles** : à chaque créneau, une option jumelée est proposée à côté de la salle seule
(`_variables_jumelage(..., repartition_evaluation=True)`). Les capacités examen des deux salles
réunies doivent loger tout l'effectif (quelles que soient les options), et la répartition coûte
**405** (`POIDS_REPARTITION_EVALUATION`), sans la pénalité de jumelage habituelle : le solveur
répartit dès qu'il manque 3 places ou plus dans la meilleure salle seule (3 × 200 > 405 > 2 × 200).
Une évaluation répartie sort comme un cours jumelé, un seul événement avec ses deux salles. Pour une
évaluation dont l'enseignement demande déjà plusieurs salles, seul le surplus passe en capacité
examen ; le manque n'y est pas mesuré.

**Regrouper les cours des enseignants** (`USE_PREF_TEACHER_FEW_DAYS`,
`optimisation/regrouper_jours_enseignant.py`) : pour chaque enseignant et chaque jour, une variable
« présent » vaut 1 s'il a au moins un cours ce jour-là. Chaque jour de présence coûte **50**, et
**120** pour une personne venue de l'extérieur (catégorie qui demande de regrouper les jours, un
vacataire par exemple) : pour lui éviter de revenir, le solveur accepte
une demi-heure après 17h30 (100), ce qu'il ne fait pas pour un permanent. Les cours déjà placés
comptent (un jour où l'enseignant vient déjà ne coûte rien de plus). Le bilan des jours de présence
par enseignant est écrit dans les journaux du worker.

**Répartir les CM sur la semaine** (`USE_PREF_CM_DAILY_LIMIT`, `optimisation/limite_cm_jour.py`) : une
journée entière de CM est éprouvante pour les étudiants. Pour chaque jour, les créneaux de CM (ceux à
placer et ceux déjà posés, tous de la même promotion) au-delà de la limite coûtent **5** chacun
(`POIDS_CM_JOUR_EXCEDENT`, par créneau de 30 min). Le solveur dépasse quand c'est le seul moyen de tout
placer. Le poids est choisi pour qu'une journée entière de CM (9 créneaux de trop avec la limite par
défaut de 6 h, soit 45) coûte moins qu'une inversion CM / TD-TP (100) : l'ordre pédagogique reste
prioritaire. La limite est un **réglage numérique** de la demande (`parameters.cmMaxHoursPerDay`, 6 par
défaut, par tranches de 30 min entre 0,5 et 11,5), saisi dans la fenêtre de génération. Ces réglages
voyagent à côté des cases à cocher : colonne `generations.parameters`, schéma
`generationParametersSchema` (shared), `do_generation(parametres=...)`, `Options.cm_max_creneaux_par_jour`.
La même préférence étale aussi les CM d'une **même ressource** : au-delà d'un CM de la ressource
le même jour (posés compris), chaque CM de plus coûte **5**, comme un créneau de trop (même liste
`cm_exces_jour`). Les ressources sont reconnues par leur code Apogée, à défaut par leur intitulé.

**Même salle pour un enseignant** (`USE_PREF_TEACHER_SAME_ROOM`, `salles/stabilite_enseignant.py`) :
pénalise (**20**) un changement de salle entre deux créneaux consécutifs d'un enseignant. Elle ne vise
que les enseignants qui ont coché « Souhaite rester dans la même salle entre deux cours »
(`users.wants_same_room`, lu dans `Enseignant.veut_meme_salle` par `repository.py`) : sans personne de
coché, la préférence n'a aucun effet. Le rapport de stabilité des salles ne parle lui aussi que d'eux.

**Cours en autonomie** (`planning/autonomie.py`) : si l'enseignement l'autorise (`allows_autonomy`),
un cours sans enseignant indiqué est placé sans enseignant, et un cours avec enseignant passe en
autonomie seulement si l'enseignant ne peut pas le faire (quota hebdomadaire de sa catégorie, ou heures
prévues pour lui sur la ressource, `teacher_teachings.hours`). L'autonomie est alors une configuration
d'enseignants de plus (`configurations_enseignants`), pénalisée (`POIDS_AUTONOMIE_DE_SECOURS` = 500)
pour que l'enseignant reste prioritaire. Une évaluation n'est jamais mise en autonomie. Le cours placé
est écrit avec `is_autonomous` et sans enseignant (`isAutonomous` dans l'événement).

**TD découpé en TP** : un TD en autonomie sans enseignant, qui n'est pas une évaluation et vise un
groupe d'au moins deux sous-groupes actifs (`peut_etre_coupe_en_tp`, `planning/autonomie.py`), peut
être scindé en **un TP par sous-groupe**, de deux façons.

- **Par le solveur**, pendant une génération : `ModeleEdt` ajoute un TP « virtuel » par sous-groupe
  (`split_groups`, `virtual_split_ids`, même identifiant de créneau que le TD) et une variable
  `split_td_tp_<cours>`. Le TD est placé entier, ou découpé avec **tous** ses TP placés (égalité
  dans `contraintes.un_placement_par_cours`) : jamais un TP sur deux, car le TP non placé n'aurait
  pas de créneau à lui pour être remis en attente. Découper coûte `POIDS_SPLIT_AUTONOMIE` = 60 : le
  solveur ne le fait que si cela place un cours bloqué (salle trop petite, sous-groupes aux
  créneaux décalés) ou évite de fortes pénalités, et garde le TD entier dès que possible. Non placé,
  le TD reçoit **une seule** erreur, la sienne (`resultats.py` ne diagnostique pas les TP virtuels)
  et part en attente entier. `writer.py` écrit le premier TP sur le créneau du TD (`slot_id`), les
  autres sans créneau, tous avec `split_from_slot_id` = le créneau du TD.
- **À la main** : `POST /timetable-entries/:id/split` (voir `docs/axes/calendrier-edt.md`), même
  résultat ; les TP suivants partent en attente.

Dans les deux cas **le créneau prévisionnel reste un TD de groupe** ; ce sont ses cours placés qui
sont des TP. Aux générations suivantes (`repository.load_courses`, règle commune
`writer.GARDE_EN_REPARTANT_DE_ZERO`) :

- **en complétant**, le TD n'est jamais recréé : les TP posés restent en place et occupent leur
  sous-groupe et leurs salles (y compris ceux sans créneau, lus par `_entrees_sans_creneau`), ceux
  en attente y restent (à poser à la main) ;
- **à partir de zéro**, sans TP verrouillé, tous les TP du découpage sont effacés et le TD est placé
  de nouveau (et peut-être redécoupé) ; si **l'un** d'eux est verrouillé, tout le découpage est
  gardé tel quel, comme en complétant : un TP non verrouillé ne disparaît pas sans être recréé.

Plus généralement, tout cours posé **sans créneau prévisionnel** (TP d'un découpage, ajout à la main,
copie, report) qui reste après l'écriture est un cours fixé pour le solveur : il occupe son public,
ses salles et ses enseignants (identifiant négatif, pour ne jamais rencontrer un créneau). En
repartant de zéro, seuls ceux que garde `GARDE_EN_REPARTANT_DE_ZERO` (verrouillés, reports, TP d'un
découpage dont l'un est verrouillé) comptent, les autres étant effacés.

**Équilibre horaire entre groupes** (`optimisation/equilibre_groupes.py`) : toujours actif dans l'objectif. Lorsque des conflits de ressources ou d'indisponibilités empêchent de placer tous les cours d'une semaine, le solveur minimise l'écart de volume horaire entre les sous-groupes d'une même promotion (`POIDS_EQUILIBRE_ECART_MAX = 4` par minute d'écart max-min et `1` par minute d'écart au maximum), tout en restant inférieur à `POIDS_COURS_NON_PLACE` (10 000) pour ne jamais sacrifier un cours plaçable.

**Limites par catégorie de personnel** : les plafonds d'un enseignant (heures par semaine, par jour,
cours d'affilée) et le regroupement de ses jours viennent de sa catégorie, lue en base avec lui
(`repository._enseignant`, jointure sur `teacher_categories`) et portée par `Enseignant`
(`plafond_semaine`, `plafond_jour`, `max_consecutifs`, `regrouper_jours`). Sans catégorie : 35 h,
7 h, 3 cours, pas de regroupement (`models/enseignant.py`). Les motifs nomment la catégorie
(« plafond de 15 h, enseignant-chercheur »). Tests : `tests/categories.py` reprend les catégories de
départ.

**Volume horaire quotidien des enseignants** (`USE_CONSTRAINT_TEACHER_DAILY_HOURS_LIMIT`,
`orchestration/contraintes.py`) : contrainte obligatoire, toujours appliquée. Limite le volume
horaire d'un enseignant sur une même journée selon sa catégorie de personnel (réglée dans les
Configurations ; 7 h sans catégorie), pour qu'il n'enchaîne pas 8 h de cours le même jour. Les cours
déjà placés de la promotion comptent ; comme la limite hebdomadaire, elle ne porte que sur les cours
de la promotion générée : les heures posées dans les autres promotions ne s'y ajoutent pas, un
enseignant peut donc dépasser sa limite en cumulant plusieurs promotions.

**Cours consécutifs maximum pour un enseignant** (`USE_CONSTRAINT_TEACHER_CONSECUTIVE_LIMIT`,
`orchestration/contraintes.py`) : contrainte obligatoire, toujours appliquée. Limite le nombre de
cours d'affilée, sans pause, selon la catégorie de personnel (3 sans catégorie). La pause déjeuner et les créneaux libres coupent l'enchaînement. Même
périmètre que la limite quotidienne : les cours de la promotion générée.

**Créneaux souhaités par les enseignants** (`kind = PREFERRED`, `repository.load_teacher_preferences`,
`orchestration/indisponibilites.py`) : un enseignant peut déclarer des plages horaires préférées
sans bloquer ni pénaliser le reste de la journée. Chaque demi-heure placée dans une plage préférée
reçoit une récompense (`POIDS_CRENEAU_PREFERE = -15`), favorisant ces créneaux sans jamais les
imposer ni empêcher un placement ailleurs.

Pour **ajouter ou changer une contrainte** : identifiant et libellé dans `packages/shared`, logique
dans `solver/orchestration/`, lecture des données dans `solver/repository.py` si besoin, un test dans
`solver/tests/`, puis mettre à jour ce fichier. Le suivi du catalogue (ce qui est fait, manquant,
prioritaire) est dans les issues GitHub (labels `solveur`, issues parentes par catégorie), pas ici.

## Commandes

```bash
docker compose up -d --build solver                 # après toute modification du solveur
docker compose logs -f solver                       # suivre une génération
```

Pour travailler hors conteneur (PostgreSQL démarré, migrations appliquées), voir `solver/README.md` :
`pip install -r requirements-dev.txt`, puis `python worker.py` avec `DATABASE_URL`, et
`python -m pytest` dans `solver/`. Les tests du solveur ne font **pas** partie de `pnpm test` ; la CI
les exécute dans un job séparé.

Lint et mise en forme, dans `solver/` (`ruff`, installé par `requirements-dev.txt`, configuré dans
`solver/ruff.toml`) : `ruff check .` et `ruff format --check .`, vérifiés par la CI avant les tests ;
`ruff check --fix .` et `ruff format .` corrigent. `pnpm format` et `pnpm lint` ne touchent pas au
Python.

## Vérification avant une génération

`GET /weeks/:weekId/generation-check` (`generations/generation-check.service.ts`, #428) ne résout
rien : l'écran l'appelle avant de lancer une génération et **avertit sans bloquer** (fenêtre
`GenerationCheckPopup`, « Générer quand même » ou « Annuler »). Elle regarde les semaines
**strictement antérieures** de l'année, pour les promotions à générer :

- les créneaux du prévisionnel (hors créneaux neutralisés) qui n'ont ni cours placé, ni cours reporté ;
- le volume horaire de chaque groupe (un sous-groupe, ou un groupe sans sous-groupe, comme
  `equilibre_groupes.py`) : tous ceux d'une promotion doivent avoir le même volume placé ou reporté.

Un créneau compte une seule fois. Un cours **reporté** (sa référence pointe vers sa copie, placée ou en
attente, dans une autre semaine) compte comme présent, et la copie, qui n'a pas de créneau, n'ajoute
jamais ses heures. C'est un constat sur les semaines passées, complémentaire de `equilibre_groupes.py`
qui équilibre, pendant la génération, la semaine en cours. Si la vérification échoue, la génération
n'est pas empêchée.

## Pièges connus

- **Pause déjeuner et samedi** (#232) : la pause de l'année (fenêtre et durée) est lue en base
  (`repository.load_lunch_break`) et passée à `do_generation(pause=...)`. Du lundi au vendredi, chaque
  groupe et chaque enseignant garde la durée libre d'affilée dans la fenêtre (`contraintes.pause_dejeuner`,
  une variable par position possible de la pause). Si des cours déjà placés l'empêchent, la pause est
  « sacrifiée » avec une pénalité de 20 000 (`POIDS_PAUSE_SACRIFIEE`), plus forte qu'un cours non placé :
  la génération ne devient jamais impossible. Entamer la fenêtre, même en gardant la pause, reste un
  dernier recours : chaque créneau de cours dans la pause habituelle (1 h 30 depuis le début de la fenêtre, 12:00-13:30 par défaut) coûte 200 (`POIDS_PAUSE_ENTAMEE`), plus que
  les préférences courantes, moins que l'autonomie de secours (500). `_departs_possibles` écarte déjà un départ qui, seul, ne
  laisserait pas de pause ; la fenêtre ne compte pas comme un trou. Le samedi n'a pas de pause et ferme à
  13:00 (`FIN_SAMEDI`). Sans `pause`, la génération prend 1 h entre 12:00 et 14:00 (`PAUSE_PAR_DEFAUT`).

- Les identifiants de contraintes sont partagés entre `packages/shared` et `solver/` : les changer
  d'un seul côté casse silencieusement la génération.
- Le worker lit la base directement : un nouveau champ de référentiel ou de créneau doit être lu
  dans `repository.py` pour que le solveur le voie.
- Les résolutions peuvent durer de quelques secondes à plusieurs minutes selon la promotion et la
  semaine ; ne pas supposer une durée.
- Le solveur s'arrête au bout de **90 s par promotion** (`max_time_in_seconds`,
  `ModeleEdt.resoudre`, `orchestration/modele.py`), sans compter la construction du modèle. Atteint,
  il rend sa meilleure solution du moment (`FEASIBLE`) : si un cours reste en attente alors qu'un
  créneau compatible est encore libre, le diagnostic le signale explicitement (`SOLVER_TIME_LIMIT`).
  Les trois promotions, traitées l'une
  après l'autre, doivent tenir dans le délai d'attente de l'écran (`TIMETABLE_GENERATION_TIMEOUT`,
  6 min) : l'augmenter oblige à vérifier celui-ci.

- Les **jours fériés et vacances** actifs de l'année (table `holidays`) rendent des jours de la semaine
  indisponibles : `repository.load_week_holidays` les lit, `Options.jours_feries` les porte et
  `orchestration/variables.py` n'y crée aucune variable de placement. Sans dates sur la semaine,
  rien n'est exclu.

## Suivi

Jalon « Solveur » ; `gh issue list --label solveur`.
