"""
Continuité et stabilité des salles pour un groupe d'étudiants.

Cette règle est une préférence flexible (soft constraint / best-effort) :
- Elle cherche à maintenir un groupe d'étudiants (par exemple un groupe de TD ayant TD puis SAE)
  dans la même salle lorsqu'il a plusieurs cours consécutifs dans la même journée.
- Si le maintien dans la même salle est impossible ou défavorable (capacité insuffisante,
  besoin de machines/ordinateurs, interdiction d'amphi pour TD/TP, ou salle requise par un autre
  groupe ayant des besoins prioritaires), le groupe change de salle sans faire échouer
  la génération (« fait sans »).
"""

from __future__ import annotations

from collections.abc import Hashable, Iterable, Sequence
from typing import Any

from models.cours import Cours
from models.enseignant import Enseignant
from models.salle import Salle
from orchestration.modele import ModeleEdt
from orchestration.options import Options
from salles.stabilite import (
    Evenement,
    Redaction,
    analyser_changements_salles,
    penaliser_changements_salle,
    presence_par_salle,
)

# Pénalité lorsqu'un groupe change de salle entre deux cours directement consécutifs le même jour
POIDS_CHANGEMENT_SALLE_GROUPE = 20


def est_stabilite_groupe_active(options: Options) -> bool:
    """Indique si la préférence de maintien dans la même salle pour un groupe est activée."""
    return bool(options.pref_group_same_room)


def _groupes_du_cours(cours: Cours, _enseignants: Sequence[Enseignant]) -> Iterable[Hashable]:
    return [g.nom for g in cours.groupes]


def ajouter_penalites_stabilite_groupe(modele: ModeleEdt, options: Options) -> None:
    """
    Construit les variables de pénalité de changement de salle pour chaque groupe
    sur des créneaux contigus d'une même journée.
    """
    if not est_stabilite_groupe_active(options):
        return
    presence = presence_par_salle(modele, _groupes_du_cours)
    modele.penalites.changement_salle_groupe.extend(
        penaliser_changements_salle(modele, presence, "grp")
    )


def _groupes_de_l_evenement(_evt: Evenement, cours: Cours | None) -> Iterable[Hashable]:
    return [g.nom for g in cours.groupes] if cours else []


def _designer_groupe(grp_nom: Hashable, _c1: Cours | None, _c2: Cours | None) -> tuple[str, str]:
    return f"Le groupe {grp_nom}", f"le groupe {grp_nom}"


def analyser_changements_salles_groupes(
    events: list[dict[str, Any]],
    cours: list[Cours],
    salles: list[Salle],
) -> list[str]:
    """
    Parcourt les cours placés et produit un rapport textuel des continuités
    et des changements de salle pour chaque groupe ayant des cours consécutifs.
    """
    return analyser_changements_salles(
        events,
        cours,
        salles,
        _groupes_de_l_evenement,
        Redaction("[Stabilité salles groupes]", _designer_groupe),
    )
