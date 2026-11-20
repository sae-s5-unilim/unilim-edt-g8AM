"""
Équilibre du volume horaire hebdomadaire entre les groupes (ou sous-groupes) d'une promotion.

Lorsque toutes les séances de la semaine peuvent être placées, chaque groupe reçoit exactement
son prévisionnel. En revanche, dès qu'une contrainte forte empêche de placer la totalité des
cours, le solveur minimise les écarts de volume horaire entre sous-groupes afin d'éviter qu'un
groupe ne perde beaucoup plus d'heures que les autres.

Le poids de cet équilibre reste strictement inférieur à ``POIDS_COURS_NON_PLACE`` (10 000) :
le solveur ne sacrifie jamais un cours plaçable pour abaisser artificiellement le total d'un
autre groupe, mais répartit les éventuelles pertes de manière équitable.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Dict, List, Set

from models.groupe import Groupe
from orchestration.modele import ModeleEdt

# Poids par minute d'écart entre le sous-groupe le plus chargé et le moins chargé.
POIDS_EQUILIBRE_ECART_MAX = 4
# Poids par minute d'écart entre le maximum et chacun des sous-groupes.
POIDS_EQUILIBRE_ECART_INDIVIDUEL = 1


def _collecter_groupes_feuilles(groupes: List[Groupe], feuilles: Set[str]) -> None:
    """Recense récursivement les noms des groupes terminaux (sans sous-groupes)."""
    for g in groupes:
        if g.sous_groupes:
            _collecter_groupes_feuilles(g.sous_groupes, feuilles)
        else:
            feuilles.add(g.nom)


def ajouter_penalites_equilibre_groupes(modele: ModeleEdt) -> None:
    """
    Ajoute à ``modele.penalites.equilibre_groupes`` des termes pénalisant les écarts de durée
    placée entre les sous-groupes d'une même promotion.
    """
    feuilles_set: Set[str] = set()
    for c in modele.cours:
        _collecter_groupes_feuilles(c.groupes, feuilles_set)

    feuilles = sorted(feuilles_set)
    if len(feuilles) < 2:
        return

    fixed_ids = modele.fixed_course_ids
    fixed_minutes: Dict[str, int] = defaultdict(int)
    max_minutes_par_groupe: Dict[str, int] = defaultdict(int)
    termes_variables: Dict[str, List[tuple[int, object]]] = defaultdict(list)

    # Réutiliser une variable booléenne « est_place » par cours non fixé pour garder le modèle compact
    est_place_par_cours: Dict[int, object] = {}
    for id_cours, c in enumerate(modele.cours):
        duree_min = int(round(c.duree * 60))
        if duree_min <= 0:
            continue

        public_feuilles = [nom for nom in feuilles if nom in modele.publics[id_cours]]
        if not public_feuilles:
            continue

        if id_cours in fixed_ids:
            for nom in public_feuilles:
                fixed_minutes[nom] += duree_min
                max_minutes_par_groupe[nom] += duree_min
            continue

        vars_list = modele.course_assignments[id_cours]
        if not vars_list:
            continue

        if id_cours not in est_place_par_cours:
            est_place = modele.model.NewBoolVar(f"est_place_eq_{id_cours}")
            modele.model.Add(est_place == sum(vars_list))
            est_place_par_cours[id_cours] = est_place
        else:
            est_place = est_place_par_cours[id_cours]

        for nom in public_feuilles:
            termes_variables[nom].append((duree_min, est_place))
            max_minutes_par_groupe[nom] += duree_min

    # Aucun cours variable : les volumes sont déjà figés, aucun arbitrage possible
    if not est_place_par_cours:
        return

    max_global = max(max_minutes_par_groupe.values(), default=0)
    if max_global <= 0:
        return

    minutes_vars = []
    for nom in feuilles:
        min_g = fixed_minutes[nom]
        max_g = max_minutes_par_groupe[nom]
        var_g = modele.model.NewIntVar(min_g, max_g, f"minutes_groupe_{nom}")
        termes = [duree_min * var for duree_min, var in termes_variables[nom]]
        modele.model.Add(var_g == min_g + sum(termes))
        minutes_vars.append(var_g)

    min_minutes = modele.model.NewIntVar(0, max_global, "equilibre_min_minutes")
    max_minutes = modele.model.NewIntVar(0, max_global, "equilibre_max_minutes")
    modele.model.AddMinEquality(min_minutes, minutes_vars)
    modele.model.AddMaxEquality(max_minutes, minutes_vars)

    modele.penalites.equilibre_groupes.append(POIDS_EQUILIBRE_ECART_MAX * (max_minutes - min_minutes))
    for var_g in minutes_vars:
        modele.penalites.equilibre_groupes.append(POIDS_EQUILIBRE_ECART_INDIVIDUEL * (max_minutes - var_g))
