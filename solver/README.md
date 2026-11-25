# Solveur

Génère les emplois du temps à partir des créneaux prévisionnels, avec
[OR-Tools](https://developers.google.com/optimization).

## Comment ça marche

Le solveur n'est pas un service web : il ne reçoit aucune requête et n'est joignable par
personne.

1. L'utilisateur demande une génération, l'API écrit une ligne dans la table `generations`
   (semaine, promotion, contraintes) et répond aussitôt.
2. Le worker prend la plus ancienne demande en attente, la passe « en cours », lit les données
   dans PostgreSQL, résout, écrit les cours placés, et marque la demande « terminée ».
3. L'écran relit la demande pour suivre l'avancement.

Ce découpage règle trois défauts de la version précédente :

| Avant                                                                                                                                                | Maintenant                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| L'API appelait le solveur en HTTP et attendait sa réponse, avec un délai d'attente de 2 min alors que certaines résolutions demandent une demi-heure | La demande est déposée puis traitée à part : plus rien n'attend     |
| Le solveur relisait toutes ses données en rappelant l'application sur des routes `/api/internal/*` ouvertes sans authentification                    | Il lit PostgreSQL directement, et ces routes disparaissent          |
| Une génération effaçait les cours de toute la semaine, toutes promotions confondues                                                                  | Elle ne touche qu'à la promotion demandée, en une seule transaction |

## Lancer

Avec le reste de l'application :

```bash
docker compose up --build
```

Seul, pour travailler dessus (PostgreSQL doit tourner et les migrations être appliquées) :

```bash
pip install -r requirements-dev.txt
DATABASE_URL=postgresql://edt:MOT_DE_PASSE@127.0.0.1:5432/unilim_edt python worker.py
```

Le worker interroge la file toutes les deux secondes et journalise ce qu'il fait. `Ctrl+C`
l'arrête une fois la demande en cours terminée.

| Variable               | Rôle                                                            | Défaut |
| ---------------------- | --------------------------------------------------------------- | ------ |
| `DATABASE_URL`         | Connexion PostgreSQL (obligatoire)                              | —      |
| `SOLVER_POLL_SECONDS`  | Délai entre deux interrogations de la file                      | `2`    |
| `SOLVER_STALE_MINUTES` | Au-delà, une demande « en cours » abandonnée repasse en attente | `60`   |
| `SOLVER_DEBUG_FILE`    | Chemin d'un fichier où déposer le détail d'une résolution       | aucun  |

## Les fichiers

| Fichier          | Rôle                                                                  |
| ---------------- | --------------------------------------------------------------------- |
| `worker.py`      | La boucle : prendre une demande, résoudre, écrire, recommencer        |
| `repository.py`  | Lecture des données dans PostgreSQL (remplace l'ancien `data/api.py`) |
| `writer.py`      | Écriture des cours placés, limitée à la promotion demandée            |
| `generation.py`  | Point d'entrée du cœur OR-Tools : `do_generation` enchaîne les étapes |
| `orchestration/` | Les étapes de la génération, une par fichier (voir ci-dessous)        |
| `models/`        | Les objets manipulés par le cœur (cours, groupes, salles...)          |
| `salles/`        | Contraintes spécifiques aux salles (ex: jumelage multi-salles)        |
| `planning/`      | Règles du planning (ex : cours verrouillé)                            |

Les étapes de `orchestration/`, dans l'ordre où `do_generation` les appelle :

| Fichier               | Rôle                                                                   |
| --------------------- | ---------------------------------------------------------------------- |
| `options.py`          | Contraintes et préférences de la demande, complétées par les défauts   |
| `indisponibilites.py` | Indisponibilités des enseignants et des salles, par créneau            |
| `modele.py`           | L'état du modèle CP-SAT : variables, occupations, pénalités            |
| `variables.py`        | Les départs possibles de chaque cours ; les cours déjà placés          |
| `preferences.py`      | Les pénalités des préférences et l'objectif (poids réunis en tête)     |
| `contraintes.py`      | Les règles strictes : un placement par cours, pas de chevauchement...  |
| `resultats.py`        | La solution traduite en événements et en erreurs                       |
| `diagnostics.py`      | Pourquoi un cours n'a pas pu être placé                                |
| `grille.py`           | La grille horaire (jours, créneaux de 30 min, pause), utilisée partout |

## Contraintes

La liste proposée à l'utilisateur vit côté API (`packages/shared/src/generation.ts`) et voyage
avec la demande. Les identifiants (`USE_CONSTRAINT_SATURDAY`, `USE_PREF_17_19H`...) sont ceux
que `orchestration/options.py` attend : les renommer d'un côté demande de le faire des deux.

Trois contraintes ne se désactivent pas, parce qu'un emploi du temps qui les enfreint n'a pas
de sens : une salle, un enseignant et un groupe ne peuvent pas être à deux endroits à la fois.

Le jumelage de plusieurs salles pour un même cours (`Cours.nb_salles > 1`) est pris en charge
dans `salles/jumelage.py` et garantit que toutes les salles sont réservées sur le même créneau,
avec une capacité cumulée suffisante.

## Tests

```bash
pip install -r requirements-dev.txt
DATABASE_URL=postgresql://edt:MOT_DE_PASSE@127.0.0.1:5432/unilim_edt python -m pytest
ruff check . && ruff format --check .   # lint et mise en forme, comme la CI (ruff.toml)
```

Écrire `127.0.0.1` et non `localhost` : sous Windows, chaque connexion attendrait sinon
l'échec de la tentative IPv6 (une quinzaine de secondes, à chaque test).

Les tests de `writer.py` travaillent dans une transaction annulée à la fin : ils ne laissent
rien dans la base. Sans `DATABASE_URL`, ils sont ignorés et seuls les tests de conversion
tournent.

## Ce qui reste à faire

- Les préférences (`USE_PREF_*`) sont reprises telles quelles : leur pondération n'a pas été
  revue, et certaines se contredisent (« tous les cours le matin » et « éviter le jeudi
  après-midi »).
- Une demande annulée en cours de route n'est pas prévue : il faut attendre la fin.
