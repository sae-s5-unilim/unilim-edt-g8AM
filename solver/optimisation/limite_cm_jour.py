"""
Journées chargées en cours magistraux (#425) : une journée de CM d'affilée est éprouvante pour les
étudiants, on préfère répartir les CM sur la semaine.

Préférence flexible : pour chaque jour, les créneaux de CM au-delà de la limite choisie (6 h par
défaut) sont pénalisés, un par un. Le solveur répartit donc les CM quand il le peut, mais dépasse
si c'est le seul moyen de tout placer.

Une génération ne porte que sur une promotion, et un CM concerne toute la promotion : tous les CM
de la demande (ceux à placer, comme ceux déjà posés) se cumulent dans la même journée.
"""

from __future__ import annotations

from collections import defaultdict
from typing import DefaultDict, Dict, List, Tuple

from ortools.sat.python import cp_model

from orchestration.grille import duree_en_creneaux, jours
from orchestration.modele import ModeleEdt
from orchestration.options import Options

# Par créneau de 30 min au-delà de la limite. Choisi pour qu'une journée entière de CM ne coûte
# jamais autant qu'une inversion CM / TD-TP (POIDS_ORDRE_CM_TD_TP = 100) : l'ordre pédagogique
# reste prioritaire sur la répartition. Pire cas avec 6 h : 9 créneaux en trop, soit 45.
POIDS_CM_JOUR_EXCEDENT = 5


def est_limite_cm_jour_active(options: Options) -> bool:
    return bool(getattr(options, "pref_cm_daily_limit", False))


def ajouter_penalites_limite_cm_jour(modele: ModeleEdt, options: Options) -> None:
    """Ajoute à ``modele.penalites.cm_exces_jour`` les créneaux de CM au-delà de la limite, par jour."""
    if not est_limite_cm_jour_active(options):
        return

    limite = options.cm_max_creneaux_par_jour
    cm_ids = [id_cours for id_cours, c in enumerate(modele.cours) if c.type == "CM"]
    if not cm_ids:
        return

    duree: Dict[int, int] = {id_cours: duree_en_creneaux(modele.cours[id_cours].duree) for id_cours in cm_ids}
    fixes: Dict[int, int] = {f.id_cours: f.id_jour for f in modele.fixed_courses}

    # Départs possibles de chaque CM à placer, regroupés par jour
    departs: DefaultDict[int, List[Tuple[int, cp_model.IntVar]]] = defaultdict(list)
    for (id_cours, id_jour, _start), vars_list in modele.course_day_start_map.items():
        if id_cours in duree and id_cours not in fixes:
            departs[id_jour].extend((duree[id_cours], var) for var in vars_list)

    for id_jour in range(len(jours)):
        deja_pose = sum(duree[id_cours] for id_cours in cm_ids if fixes.get(id_cours) == id_jour)
        variables = departs.get(id_jour, [])
        maximum = deja_pose + sum(creneaux for creneaux, _ in variables)
        if maximum <= limite:
            continue  # Cette journée ne peut pas dépasser : rien à pénaliser

        exces = modele.model.NewIntVar(0, maximum - limite, f"cm_exces_jour_{id_jour}")
        total = deja_pose + sum(creneaux * var for creneaux, var in variables)
        modele.model.Add(exces >= total - limite)
        modele.penalites.cm_exces_jour.append(exces)
