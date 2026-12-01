# Axe Données (Prisma, PostgreSQL, jeu de démo)

> Dernière vérification : 2026-12-01 (`main` à 5e0d9c5 : enseignements sur toute l'année, nettoyage des tests d'API). Mettre à jour cette ligne à chaque relecture.

## Où est le code

- Schéma : `apps/api/prisma/schema.prisma` ; migrations : `apps/api/prisma/migrations/` ;
  jeu de démo : `apps/api/prisma/seed/` (son `README.md` détaille les fichiers).
- Client Prisma généré dans `apps/api/src/generated/` (non versionné) : à régénérer après tout
  changement de schéma.
- Modèles : `User`, `Year`, `Period`, `Week`, `Alert`, `Promotion`, `PromotionPeriod`, `Group`,
  `Subgroup`, `Teacher`, `Teaching`, `TeacherTeaching`, `Room`, `TeachingRoom`, `RoomAvailability`,
  `TeacherAvailability`, `Slot`, `SlotTeacher`, `TimetableEntry`, `TimetableEntryRoom`,
  `TimetableEntryTeacher`, `CourseTypeStyle`, `Label`, `Generation`. Lire le schéma pour la liste à
  jour des enums (`Role`, `Periodicity`, `CourseType`, `AvailabilityKind`, `AvailabilityNature`,
  `Weekday`, `GenerationStatus`). La catégorie de personnel d'un enseignant n'est pas une
  énumération : c'est une table réglable (`TeacherCategory`, `teachers.category_id`), créée par la
  migration `20261124170000_teacher_categories_and_service_adjustments` avec Enseignant (396 h),
  Enseignant-chercheur (184 h) et Vacataire (sans heures dues), qui reprend les anciens statuts
  (poste, chercheur, intervenant ; « autre » devient sans catégorie). `ServiceAdjustment` garde les
  ajustements d'heures dues de chaque enseignant, suppressions comprises (`deleted_at`).

## Règles et invariants

- Modèles et champs en **anglais**, tables et colonnes en snake_case (`@map`).
- Heures de début et de fin : type `time` (`startTime`, lu `08:30`). Prisma les manipule comme une
  date du 1er janvier 1970 en UTC : `new Date('1970-01-01T08:30:00.000Z')`.
- Durées en **minutes** (entiers) : `durationMinutes: 90` = 1 h 30. Les volumes horaires des
  enseignements restent en **heures** (`cmHoursInitial: 15`).
- Disponibilités : les tables `*_availabilities` gardent la saisie telle quelle (`kind` =
  `UNAVAILABLE` ou `AVAILABLE`, et une `nature`) ; les heures d'indisponibilité effectives se
  **calculent** à partir de ces règles et ne sont jamais écrites en base
  (`apps/api/src/common/availability.ts`).
- **Aucune contrainte de double réservation en base** : un enseignant ou une salle peut porter deux
  cours au même moment (le même cours pour deux groupes, par exemple). Les contrôles sont dans
  l'API et le solveur.
- Suppression : `NoAction` = refusée si l'élément est utilisé (409) ; `Cascade` = éléments rattachés.
- Contraintes CHECK : à écrire à la main dans le SQL de la migration
  (`prisma migrate dev --create-only`) et à rappeler en commentaire sur le modèle.
- `Teaching.promotionId` (`promotion_id`, migration `20261201090000_add_teaching_promotion`) :
  enseignement sur toute l'année d'une promotion. CHECK `period_id IS NULL OR promotion_id IS NULL`.
  La migration rattache à sa promotion un enseignement sans période dont tous les créneaux visent
  une seule promotion ; le jeu de démo le fait pour EE1A, EE2A et EE3A (champ `promotion` de
  `teachings.json`). Règles : `docs/axes/referentiels.md`.
- Le calendrier prévisionnel (`Slot`) est la base de la génération : un créneau vise exactement une
  promotion, un groupe ou un sous-groupe.
- Tiers temps d'une évaluation (`Slot` et `TimetableEntry`) : `isExtraTimeIncluded` (compris dans
  la durée, vrai par défaut) et `extraTimeMinutes` (saisi à la main, `null` = calculé ; CHECK
  `> 0`). La migration `20261125150000_add_evaluation_extra_time` a passé les évaluations déjà
  saisies à faux pour que leur réservation ne change pas. Règles : `docs/axes/calendrier-edt.md`.
- `TimetableEntry.slotId` est unique : un créneau a au plus un cours placé. Seule exception, un TD
  en autonomie cassé en TP (un par sous-groupe) : le premier TP garde `slotId`, et **tous** portent
  `splitFromSlotId` (`split_from_slot_id`, migration `20261130120000_add_entry_split_from_slot`),
  qui relie les TP d'un même découpage au créneau du TD (supprimés avec lui, `Cascade`). Détail
  dans `docs/axes/calendrier-edt.md` et `docs/axes/solveur.md`.

## Commandes (préfixe `pnpm --filter @unilim-edt/api`)

| Commande                         | Effet                                                               |
| -------------------------------- | ------------------------------------------------------------------- |
| `prisma:generate`                | Régénère le client (après `pnpm --filter @unilim-edt/shared build`) |
| `prisma:migrate -- --name <nom>` | Crée une migration après une modification du schéma                 |
| `prisma:deploy`                  | Applique les migrations en attente                                  |
| `prisma:seed`                    | Charge le jeu de démo (base vide uniquement)                        |
| `prisma:reset`                   | **Efface la base locale** : jamais sans l'accord de la personne     |

Diagnostic : `pnpm --filter @unilim-edt/api exec prisma migrate status`. Une erreur
`column … does not exist` ou `table … does not exist` signifie que la base locale a été créée avec
un ancien schéma ; si les historiques ont divergé, seule une base neuve rattrape l'écart.

## Pièges connus

- `DATABASE_URL` : écrire `127.0.0.1` et non `localhost` (règle du groupe ; sous Windows,
  `localhost` coûtait 15 s par connexion). Le mot de passe de l'URL doit être celui de
  `POSTGRES_PASSWORD`, sinon erreur 503 ou P1000.
- **Doc contradictoire à trancher** : le README racine dit que `prisma:reset` ne relance pas le seed
  (enchaîner `prisma:seed`), celui du seed dit qu'il « recharge tout ». Par prudence, enchaîner
  `prisma:seed` et corriger l'un des deux README quand c'est vérifié.
- La CLI Prisma dépose de la documentation dans `apps/api/.agents/` et `apps/api/.claude/skills/` à
  chaque `generate` : ces dossiers sont **ignorés par git**, ne pas les ajouter.
- Les tests d'API tournent sur la vraie base locale, avec des données uniques qu'ils nettoient
  eux-mêmes : ne pas y laisser de données de test, ne pas lancer deux fois en parallèle.
  Le nettoyage (`afterAll`) doit marcher même si le test s'est arrêté en route : retirer d'abord
  les liens `slot_teachers` et `timetable_entry_teachers` (`NoAction`) d'un enseignant de test,
  sinon la suppression de son année est refusée et tout reste en base.

## Suivi

Issues : `gh issue list --label back` et le jalon « Référentiels ».
