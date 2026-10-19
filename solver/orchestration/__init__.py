"""
Étapes de la génération d'un emploi du temps, appelées dans l'ordre par `generation.do_generation`.

- `options` : les contraintes et préférences retenues pour une génération ;
- `indisponibilites` : qui est bloqué, et quand ;
- `modele` : l'état du modèle CP-SAT (variables, occupations, pénalités) ;
- `variables` : les départs possibles de chaque cours ;
- `preferences` : les pénalités et l'objectif ;
- `contraintes` : les règles strictes ;
- `resultats` : la solution traduite en événements et en erreurs ;
- `diagnostics` : pourquoi un cours n'a pas pu être placé.

`grille` (jours, créneaux de 30 min, pause, plages des préférences) sert à toutes les étapes.
"""
