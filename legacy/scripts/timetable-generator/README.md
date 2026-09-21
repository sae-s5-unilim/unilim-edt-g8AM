# Timetable Generator 📅

Ce projet est un générateur d'emploi du temps automatique utilisant la programmation par contraintes (CSP). Il s'appuie sur la bibliothèque **Google OR-Tools** pour optimiser l'affectation des cours, des enseignants et des salles, tout en respectant un ensemble strict de contraintes et de préférences (trous, horaires, capacités).

## ⚙️ Comment installer le code

### Prérequis
* **Python 3.9+**
* Un environnement virtuel est recommandé.

### Installation

1.  **Cloner le projet** et se déplacer dans le répertoire :
    ```bash
    git clone https://github.com/fclaux/timetable-generator
    cd timetable-generator
    ```

2.  **Installer les dépendances** :
    Le projet nécessite principalement `ortools` pour le solveur et `requests`.
    ```bash
    pip install -r requirements.txt
    ```

3.  **Lancer la génération** :
    Exécutez le script principal pour lancer le calcul et générer le fichier de sortie `edt.json`.
    ```bash
    python app.py
    ```

---

## 🏗 Architecture du code

Le projet est structuré de manière modulaire, séparant la logique de résolution (Solver), les modèles de données et les utilitaires.

### Entrées et Sorties

*   **Entrées** : Le programme charge toutes ses données depuis le fichier [data.py](data\data.py). Celles-ci incluent :
    *   La liste des `cours` à planifier (matière, groupe, enseignant, durée...).
    *   La liste des `salles` disponibles (capacité, équipement...).
    *   Les `indisponibilites_enseignants` et `indisponibilites_salles`.
    *   La hiérarchie des `groupes` et leurs effectifs.

*   **Sortie** : Le programme génère un unique fichier [edt.json](edt.json) qui contient l'emploi du temps complet et optimisé. Exemple :
```json
[
    {
        "code": "TIN01A2M",
        "cible": [
            "G1A",
            "G1B"
        ],
        "prof": "Durand",
        "jour": "Mardi",
        "debut": "10:00",
        "fin": "12:00",
        "salle": "R46/R47",
        "type": "TD"
    },
    {
        ...
    }
]
```


### Structure des fichiers

* **`app.py`** : Point d'entrée principal. Il orchestre la génération :
    * Configuration des paramètres (contraintes activées/désactivées).
    * Définition des variables de décision `(cours, jour, créneau, salle)`.
    * Application des contraintes "dures" (chevauchements, capacités, indisponibilités).
    * Application des "soft constraints" (préférences de confort).
    * Résolution et export vers `edt.json`.
* **`data/data.py`** : Gestionnaire des données d'entrée. Ce fichier centralise l'import des informations nécessaires au solveur (`cours`, `salles`, `indisponibilites`). Il fonctionne selon deux modes :
    * **Mode Mock** : Utilise des données statiques codées en dur pour les tests, le développement ou la démonstration (sans dépendance externe).
    * **Mode API** : Effectue des requêtes HTTP vers l'application web pour récupérer les données réelles en temps réel.
* **`models/`** : Définitions des objets métiers utilisés par le solveur.
    * `cours.py` : Définit la structure d'un cours (Matière, Prof, Durée, Type, Groupes).
    * `enseignant.py` : Gestion des objets enseignants.
    * `groupe.py`, `matiere.py`, `salle.py` : Modèles respectifs pour les entités (implémentation dataclasses).
* **`utils/group_resolver.py`** : Utilitaire permettant de gérer la hiérarchie des groupes (ex: "BUT1" inclut "G1A", "G1B", etc.) afin d'assurer que les contraintes de chevauchement s'appliquent correctement entre les promos et les sous-groupes.
* **Données** :
    * `edt.json` : Fichier de sortie contenant l'emploi du temps résolu.
    * `data.json` : Contient les données brutes des cours à placer.

### Fonctionnement du Solveur (`app.py`)

Le solveur traverse plusieurs phases logiques :
1.  **Variables** : Création d'une grille booléenne 4D pour chaque combinaison possible `(id_cours, id_jour, id_creneau, salle_numero)`.
2.  **Contraintes** :
    * Chaque cours doit être placé exactement une fois.
    * Pas de chevauchement de salle, de professeur, ou de groupe d'étudiants.
    * Respect des capacités des salles et équipements (PC requis).
    * Respect des indisponibilités déclarées (Profs/Salles).
3.  **Préférences** :
    * Les préférences ne bloquent pas une solution, elles influencent le solveur en ajoutant des pénalités ou des récompenses.
    * Minimisation des "trous" dans l'emploi du temps étudiant.
    * Préférences horaires (ex: pas de cours le jeudi après-midi, éviter le créneau 17h30-19h30).
    * Préférence pour les cours magistraux (CM) le matin.
4.  **Activer/désactiver les contraintes** :

Dans `app.py`, toutes les contraintes sont contrôlées via des flags :

```python
USE_CONSTRAINT_ASSIGN_EACH_COURSE = True
USE_CONSTRAINT_ROOM_NO_OVERLAP = True
USE_CONSTRAINT_TEACHER_NO_OVERLAP = True
USE_CONSTRAINT_STUDENT_NO_OVERLAP = True
USE_CONSTRAINT_INDISPO_TEACHERS = True
USE_CONSTRAINT_INDISPO_ROOMS = True

USE_PREF = True
USE_PREF_COURSES_MORNING = True
USE_PREF_17_19H = True
USE_PREF_GROUP_COURSES = False
USE_PREF_THURSDAY_AFTERNOON = False
USE_PREF_CM_MORNING = True
```
5.  **Template générique d'une contrainte/préférence** :
```python
if USE_MY_NEW_CONSTRAINT:
    for id_jour, jour in enumerate(jours):
        for id_creneau, horaire in enumerate(creneaux):
            for (id_cours, j, start, salle), var in start_vars.items():

                # Condition d'interdiction ou de limitation
                if <condition>:
                    model.Add(var == 0)          # Interdire
                    # ou
                    # model.Add(sum(...) <= 1)   # Limiter
```

---

## ⚡ Test de performance

Les temps d'exécution varient fortement selon la complexité des contraintes activées (notamment le regroupement des cours pour éviter les trous) et l'espace de recherche (salles définies ou non).

Voici les résultats observés :

| Temps d'exécution | Détail du scénario |
| :--- | :--- |
| **29 min 20 s** | **Scénario complexe** : Salle à générer (allocation dynamique).<br>Préférences : éviter les cours tardifs, libérer le jeudi après-midi. |
| **23 s** | **Scénario optimisé** : Salles déjà gérées (ou contraintes simplifiées).<br>Préférences : CM le matin, éviter les cours tardifs, libérer le jeudi après-midi, grouper les cours (éviter les trous). |

## 🚧 Limitations connues

### Gestion des erreurs complexes
Lorsque les données ou contraintes sont incompatibles, le solveur peut échouer sans indiquer précisément quelle contrainte bloque la solution.
> L’analyse des conflits reste donc difficile et nécessite une inspection manuelle.

### Temps de calcul parfois long
Lorsque trop de contraintes sont activées (salles dynamiques, regroupement, préférences horaires, gestion fine des groupes…), le solveur peut nécessiter plusieurs minutes, voire plus, pour trouver une solution optimale.

### Difficulté à estimer le temps de calcul
Le temps de résolution dépend fortement de la combinaison des contraintes, de leur nature et de la densité des cours. Il est donc difficile de prévoir à l’avance si un scénario prendra **10 secondes** ou **30 minutes**.

---

## 📅 Roadmap

### Système intelligent de relaxation des contraintes
En cas d'échec total, le solveur pourra :
* Proposer automatiquement des contraintes à désactiver.
* Relancer le calcul jusqu’à obtenir au moins une solution.
* Marquer les cours ayant nécessité un assouplissement via un flag dans l’export (`violated_constraint`).

> Cela garantirait un emploi du temps toujours généré, même imparfait.

### Optimisation du code
Refactorisation et amélioration du solveur pour :
* Réduire le nombre de variables.
* Optimiser les itérations.
* Limiter l’espace de recherche.

### Potentiel interfaçage en C++
Exploration d’une version avec la biblitohèque OR-Tools en C++ pour réduire le temps de calcul.