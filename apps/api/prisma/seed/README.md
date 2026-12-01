# Jeu de données de démo

```bash
pnpm --filter @unilim-edt/api prisma:seed    # sur une base vide
pnpm --filter @unilim-edt/api prisma:reset   # efface la base locale et recharge tout
```

## D'où viennent les données

Le calendrier prévisionnel, les enseignants et leurs comptes viennent d'un **prévisionnel au format
CSV** (une ligne par enseignant, semaine, ressource et public), converti par
`convertir-previsionnel.ts`. Les promotions, les salles et les libellés viennent des données de l'ancienne
application, reprises dans `data/`.

| Fichier                    | Contenu                                                                       |
| -------------------------- | ----------------------------------------------------------------------------- |
| `years.json`               | L'année 2024-2025 : rentrée, zone A, vacances, semestres et 38 semaines       |
| `users.json`               | Comptes : 3 comptes de service et 51 enseignants                              |
| `teachers.json`            | Enseignants de l'année, par trigramme, avec leur catégorie                    |
| `promotions.json`          | Promotions, groupes de TD, groupes de TP et effectifs                         |
| `teachings.json`           | 108 enseignements et volumes horaires `[initiale, continue]`                  |
| `rooms.json`               | Salles et capacités                                                           |
| `teaching-rooms.json`      | Salles possibles par enseignement et par type de cours                        |
| `room-availabilities.json` | Indisponibilités de salles (sans semaine = toutes les semaines)               |
| `slots.json`               | **Calendrier prévisionnel** : 4 046 créneaux                                  |
| `timetable-entries.json`   | Emploi du temps placé : **vide**, c'est la génération qui le produit          |
| `course-type-styles.json`  | Couleurs et libellés des types de cours                                       |
| `labels.json`              | Libellés d'interface personnalisables                                         |
| `referentiel/`             | Entrée de la conversion : ancien référentiel (enseignements, salles, comptes) |

La rentrée (lundi 2 septembre 2024, rentrée des élèves) et les vacances de la zone A viennent du
calendrier scolaire officiel (data.education.gouv.fr, jeu « fr-en-calendrier-scolaire », année
2024-2025). L'API donne la fin des vacances comme le jour de la reprise à minuit, heure de Paris :
`endDate` est donc la veille de la reprise. Les vacances d'été ne sont pas reprises. Les jours
fériés sont calculés (`getFrenchPublicHolidays`). Les 38 semaines sont datées à partir de la
rentrée en sautant les semaines de vacances.

Un créneau prévisionnel s'écrit sur une ligne :
`[semaine, code Apogée, public, type, durée en minutes, [enseignants]]`, par exemple
`[3, "TIN01A5M", "BUT1/G3/G3A", "TP", 120, ["NM"]]`. Le public est une promotion (`BUT1`),
un groupe de TD (`BUT1/G1`) ou un groupe de TP (`BUT1/G1/G1A`). Un créneau sans enseignant
s'écrit `[]` (781 d'entre eux : voir plus bas).

## Mots de passe

Convention de l'ancienne application : `<identifiant>123`.

| Comptes                       | Mot de passe               | Type       |
| ----------------------------- | -------------------------- | ---------- |
| `admin`, `reader`, `extended` | `admin123`, `reader123`, … | définitif  |
| Enseignants (`jl`, `nm`, …)   | `jl123`, `nm123`, …        | provisoire |

Les trois comptes de service se connectent directement. Un enseignant doit choisir son mot de
passe définitif à sa première connexion.

## Régénérer à partir d'un autre CSV

```bash
pnpm --filter @unilim-edt/api prisma:convertir-previsionnel chemin/vers/prev.csv
```

Le script réécrit les fichiers de `data/` listés ci-dessus et affiche un compte rendu. Il est
relançable : ses entrées (le CSV, `promotions.json`, `referentiel/`) ne sont jamais modifiées.

**Le CSV n'est pas versionné** : il contient des noms d'enseignants et leurs volumes horaires
réels. Les fichiers générés en contiennent une partie ; le dépôt est privé.

Colonnes attendues : `nom;prenom;Categorie;annee;semaine;matiere;hcours;hTD;hTP;groupe`. Une seule
colonne d'heures est non nulle par ligne ; `groupe` vaut `0` (la promotion), `11` (groupe de TD :
année 1, groupe 1) ou `111` (groupe de TP : année 1, groupe 1, sous-groupe 1). Le rang du groupe
suit l'ordre de `promotions.json` : `21` est le premier groupe de BUT2 (« G4 »).

## Ce que la conversion suppose

Le CSV donne des heures par semaine, pas des créneaux. Ces choix sont des **hypothèses**, pas des
données :

- **Découpage** : un CM se découpe en séances d'1 h 30, un TD ou un TP en séances de 2 h. Un reste
  de moins d'une heure s'ajoute à la dernière séance (2 h de CM : un créneau de 2 h). Les heures
  sont conservées exactement (366 h de CM, 3 096 h de TD, 4 294 h de TP).
- **Cours sans enseignant** : un « enseignant » dont le prénom est identique au nom (`G1`, `G1A`,
  `G8`, `X`, `Z`…) n'est pas une personne mais un cours en autonomie. Il devient un créneau sans
  enseignant, pas un compte.
- **Comptes** : trigramme = initiale du prénom + initiale du nom (`NM`), puis lettres suivantes en
  cas de doublon. Les 12 enseignants déjà présents dans l'ancien jeu gardent leur compte et leur
  trigramme. Identifiant = trigramme en minuscules, adresse `<identifiant>@example.com`.
- **Catégorie de personnel** (heures dues et plafonds du solveur) : `Vacataire` → Vacataire,
  `Superieur` → Enseignant-chercheur, `Secondaire` → Enseignant. Les catégories sont créées par la
  migration ; le seed les retrouve par leur nom (`teachers.json`, champ `category`).
- **Enseignements** : un code du CSV est rattaché à l'ancien référentiel par son code exact, puis
  sans la lettre de parcours (`R5A.08` → `R5.08`). Une variante `A`/`B` (`R1.08B`) devient un
  enseignement à part qui reprend le titre et les salles de la base. Un code inconnu (`EE1A`,
  `S4.St`) devient un enseignement dont le titre est le code, sans salles imposées ; ses volumes
  sont ceux du public le plus chargé. Sans période et ne visant qu'une promotion (`EE1A` : BUT1), il
  est rattaché à cette promotion pour toute l'année (champ `promotion` de `teachings.json`).
- **Semaines** : les 38 semaines du CSV sont numérotées `S1` à `S38`, dans une seule année
  semestrielle. L'année trimestrielle vide qu'avait l'ancien jeu est supprimée.

## Ce que ce jeu de données demande au solveur

Mesuré à la conversion (le compte rendu les affiche) :

- **8 couples (sous-groupe, semaine)** dépassent 50 h, le maximum qui tient dans une semaine sans
  samedi : aucun emploi du temps ne peut les satisfaire.
- **Plafond d'heures par enseignant** : 12 couples (enseignant, semaine) dépassent, par promotion,
  le plafond de leur catégorie (15 h enseignant-chercheur, 20 h vacataire, 35 h enseignant). La génération de la
  promotion et de la semaine concernées ne place alors **aucun** cours : décocher « Volume horaire
  hebdomadaire » sur l'écran de génération la débloque.

Vérifié sur une base chargée : BUT1 semaine 12 (83 créneaux) est placée en entier en une vingtaine
de secondes ; BUT1 semaine 8 (59 créneaux) ne l'est qu'une fois le plafond désactivé.
