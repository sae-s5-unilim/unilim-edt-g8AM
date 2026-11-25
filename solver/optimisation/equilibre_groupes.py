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
from dataclasses import dataclass, field

from models.groupe import Groupe
from orchestration.modele import ModeleEdt

# Poids par minute d'écart entre le sous-groupe le plus chargé et le moins chargé.
POIDS_EQUILIBRE_ECART_MAX = 4
# Poids par minute d'écart entre le maximum et chacun des sous-groupes.
POIDS_EQUILIBRE_ECART_INDIVIDUEL = 1


def _collecter_groupes_feuilles(groupes: list[Groupe], feuilles: set[str]) -> None:
    """Recense récursivement les noms des groupes terminaux (sans sous-groupes)."""
    for g in groupes:
        if g.sous_groupes:
            _collecter_groupes_feuilles(g.sous_groupes, feuilles)
        else:
            feuilles.add(g.nom)


@dataclass
class _Volumes:
    """Minutes de chaque groupe terminal : déjà placées, au plus, et termes variables."""

    fixes: defaultdict[str, int] = field(default_factory=lambda: defaultdict(int))
    maximum: defaultdict[str, int] = field(default_factory=lambda: defaultdict(int))
    termes: defaultdict[str, list[tuple[int, object]]] = field(
        default_factory=lambda: defaultdict(list)
    )
    # Une variable booléenne « est_place » par cours non fixé, partagée par ses groupes
    nb_cours_variables: int = 0


def _volumes(modele: ModeleEdt, feuilles: list[str]) -> _Volumes:
    volumes = _Volumes()
    fixed_ids = modele.fixed_course_ids
    for id_cours, c in enumerate(modele.cours):
        duree_min = round(c.duree * 60)
        if duree_min <= 0:
            continue

        public_feuilles = [nom for nom in feuilles if nom in modele.publics[id_cours]]
        if not public_feuilles:
            continue

        if id_cours in fixed_ids:
            for nom in public_feuilles:
                volumes.fixes[nom] += duree_min
                volumes.maximum[nom] += duree_min
            continue

        vars_list = modele.course_assignments[id_cours]
        if not vars_list:
            continue

        est_place = modele.model.NewBoolVar(f"est_place_eq_{id_cours}")
        modele.model.Add(est_place == sum(vars_list))
        volumes.nb_cours_variables += 1
        for nom in public_feuilles:
            volumes.termes[nom].append((duree_min, est_place))
            volumes.maximum[nom] += duree_min
    return volumes


def ajouter_penalites_equilibre_groupes(modele: ModeleEdt) -> None:
    """
    Ajoute à ``modele.penalites.equilibre_groupes`` des termes pénalisant les écarts de durée
    placée entre les sous-groupes d'une même promotion.
    """
    feuilles_set: set[str] = set()
    for c in modele.cours:
        _collecter_groupes_feuilles(c.groupes, feuilles_set)

    feuilles = sorted(feuilles_set)
    if len(feuilles) < 2:
        return

    volumes = _volumes(modele, feuilles)
    # Aucun cours variable : les volumes sont déjà figés, aucun arbitrage possible
    if not volumes.nb_cours_variables:
        return

    max_global = max(volumes.maximum.values(), default=0)
    if max_global <= 0:
        return

    minutes_vars = []
    for nom in feuilles:
        min_g = volumes.fixes[nom]
        max_g = volumes.maximum[nom]
        var_g = modele.model.NewIntVar(min_g, max_g, f"minutes_groupe_{nom}")
        termes = [duree_min * var for duree_min, var in volumes.termes[nom]]
        modele.model.Add(var_g == min_g + sum(termes))
        minutes_vars.append(var_g)

    min_minutes = modele.model.NewIntVar(0, max_global, "equilibre_min_minutes")
    max_minutes = modele.model.NewIntVar(0, max_global, "equilibre_max_minutes")
    modele.model.AddMinEquality(min_minutes, minutes_vars)
    modele.model.AddMaxEquality(max_minutes, minutes_vars)

    modele.penalites.equilibre_groupes.append(
        POIDS_EQUILIBRE_ECART_MAX * (max_minutes - min_minutes)
    )
    for var_g in minutes_vars:
        modele.penalites.equilibre_groupes.append(
            POIDS_EQUILIBRE_ECART_INDIVIDUEL * (max_minutes - var_g)
        )
