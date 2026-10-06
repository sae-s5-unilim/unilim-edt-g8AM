# Jeu de données de démo

```bash
pnpm --filter @unilim-edt/api prisma:seed    # sur une base vide
pnpm --filter @unilim-edt/api prisma:reset   # efface la base locale et recharge tout
```

## D'où viennent les données

Elles reprennent **à l'identique** celles des seeders de l'ancienne application
(`legacy/database/seeders`) : les seeders Laravel ont été exécutés sur une base MariaDB, puis
le résultat a été converti dans les fichiers de `data/`. Le calendrier prévisionnel a été
vérifié : même nombre d'heures pour chacune des 127 combinaisons enseignement × type de cours.

| Fichier                    | Contenu                                                          |
| -------------------------- | ---------------------------------------------------------------- |
| `years.json`               | Années, périodes (semestres ou trimestres) et semaines           |
| `users.json`               | Comptes (administrateur, consultation, responsable, enseignants) |
| `teachers.json`            | Enseignants de chaque année, par trigramme                       |
| `promotions.json`          | Promotions, groupes de TD, groupes de TP et effectifs            |
| `teachings.json`           | Enseignements et volumes horaires `[initiale, continue]`         |
| `rooms.json`               | Salles et capacités                                              |
| `teaching-rooms.json`      | Salles possibles par enseignement et par type de cours           |
| `room-availabilities.json` | Indisponibilités de salles (sans semaine = toutes les semaines)  |
| `slots.json`               | **Calendrier prévisionnel** : 1 817 créneaux                     |
| `timetable-entries.json`   | Emploi du temps de démo : 116 cours placés                       |
| `course-type-styles.json`  | Couleurs et libellés des types de cours                          |
| `labels.json`              | Libellés d'interface personnalisables                            |

Un créneau prévisionnel s'écrit sur une ligne :
`[semaine, code Apogée, public, type, durée en minutes, [enseignants]]`, par exemple
`[3, "TIN01A5M", "BUT1/G3/G3A", "TP", 120, ["NM"]]`. Le public est une promotion (`BUT1`),
un groupe de TD (`BUT1/G1`) ou un groupe de TP (`BUT1/G1/G1A`). Dans l'emploi du temps,
l'heure de début s'écrit `"08:30"`.

## Mots de passe

Convention de l'ancienne application : `<identifiant>123`.

| Comptes                       | Mot de passe               | Type       |
| ----------------------------- | -------------------------- | ---------- |
| `admin`, `reader`, `extended` | `admin123`, `reader123`, … | définitif  |
| Enseignants (`jl`, `nm`, …)   | `jl123`, `nm123`, …        | provisoire |

Les trois comptes de service se connectent directement. Un enseignant doit choisir son mot de
passe définitif à sa première connexion.

## Écarts avec les données d'origine

Les données d'origine contenaient des incohérences que le nouveau schéma refuse :

- **23 enseignements en double** (même code Apogée la même année, parfois avec des volumes
  horaires différents, ex. SAÉ 2.01). Seul le premier de chaque paire est gardé ; c'est aussi
  celui qu'utilisait le calendrier prévisionnel.
- **Emploi du temps de démo** : 79 des 116 cours placés ne correspondaient pas à leur créneau
  prévisionnel (autre semaine ou autre durée). Ils sont gardés comme cours « ajoutés à la
  main », sans lien vers un créneau ; les 37 autres sont reliés.
- Le seeder d'origine référençait un enseignant « Z » et un enseignement « WEB_R1.05 »
  inexistants : ces lignes n'avaient déjà pas été créées.
