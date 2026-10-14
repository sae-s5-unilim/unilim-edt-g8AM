"""
Étapes de la génération d'un emploi du temps, appelées dans l'ordre par `generation.do_generation`.

- `grid` : la grille horaire (jours, créneaux de 30 min, pause, plages des préférences) ;
- `options` : les contraintes et préférences retenues pour une génération ;
- `unavailabilities` : qui est bloqué, et quand ;
- `model` : l'état du modèle CP-SAT (variables, occupations, pénalités) ;
- `variables` : les départs possibles de chaque cours ;
- `constraints` : les règles strictes ;
- `preferences` : les pénalités et l'objectif ;
- `results` : la solution traduite en événements et en erreurs ;
- `diagnostics` : pourquoi un cours n'a pas pu être placé.
"""
