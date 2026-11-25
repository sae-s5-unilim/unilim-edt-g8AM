"""
Stabilité et continuité des salles pour un enseignant :
Favorise le maintien d'un enseignant dans la même salle pour ses cours consécutifs (cours d'affilée).

Seuls les enseignants qui ont coché « Souhaite rester dans la même salle entre deux cours »
(`Enseignant.veut_meme_salle`) sont concernés : la préférence ne vise personne d'autre.

Règles métier :
1. Préférence flexible : si le solveur ne peut pas maintenir l'enseignant dans la même salle
   (conflit de salle, effectif nécessitant une autre capacité, ordinateurs requis, ou amphi
   non autorisé pour les TD/TP), l'enseignant change de salle sans bloquer la génération (« fait sans »).
2. Priorité absolue aux contraintes dures :
   - Capacité minimale respectée (USE_CONSTRAINT_ROOM_TOO_SMALL).
   - Postes informatiques respectés (USE_CONSTRAINT_ROOM_TOO_SMALL_PC).
   - Interdiction formelle des amphithéâtres pour les groupes de TD et TP.
   - Non-chevauchement des salles (une seule activité par salle au même moment).
3. Intégration dans la fonction objectif :
   - Pénalise les changements de salle entre créneaux consécutifs d'un même enseignant.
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

# Pénalité appliquée pour chaque changement de salle entre deux créneaux consécutifs d'un enseignant.
# Ce poids (20) est supérieur aux légères différences de surplus de capacité (quelques places),
# mais reste inférieur aux contraintes prioritaires (cours non placé = 10 000, amphi pour promo = 50).
POIDS_CHANGEMENT_SALLE_ENSEIGNANT = 20


def est_stabilite_active(options: Options) -> bool:
    """Vérifie si la préférence de continuité de salle pour les enseignants est activée."""
    return bool(getattr(options, "pref_teacher_same_room", False))


def enseignants_concernes(enseignants: Iterable[Enseignant]) -> set[int]:
    """Identifiants des enseignants qui souhaitent rester dans la même salle entre deux cours."""
    return {e.id for e in enseignants if e.veut_meme_salle}


def _enseignants_du_cours(_cours: Cours, enseignants: Sequence[Enseignant]) -> Iterable[Hashable]:
    return [e.id for e in enseignants]


def ajouter_penalites_stabilite_enseignant(modele: ModeleEdt, options: Options) -> None:
    """
    Construit les variables de pénalité de changement de salle pour chaque enseignant
    sur des créneaux contigus d'une même journée.
    """
    if not est_stabilite_active(options):
        return
    # Seuls les enseignants qui souhaitent rester dans la même salle sont concernés
    concernes = enseignants_concernes(modele.all_teachers.values())
    if not concernes:
        return
    presence = presence_par_salle(modele, _enseignants_du_cours)
    modele.penalites.changement_salle_enseignant.extend(
        penaliser_changements_salle(modele, presence, "ens", concernes)
    )


def _enseignants_de_l_evenement(evt: Evenement, _cours: Cours | None) -> Iterable[Hashable]:
    return evt.get("teacherIds", [])


def _designer_enseignant(
    teacher_id: Hashable, c1: Cours | None, c2: Cours | None
) -> tuple[str, str]:
    ens_obj = None
    if c1:
        ens_obj = next((e for e in c1.enseignants if e.id == teacher_id), None)
    if not ens_obj and c2:
        ens_obj = next((e for e in c2.enseignants if e.id == teacher_id), None)
    nom_ens = ens_obj.nom_complet() if ens_obj else f"Enseignant {teacher_id}"
    return nom_ens, nom_ens


def analyser_changements_salles_enseignants(
    events: list[dict[str, Any]],
    cours: list[Cours],
    salles: list[Salle],
) -> list[str]:
    """
    Parcourt les cours placés et produit un rapport textuel des continuités
    et des changements de salle pour chaque enseignant ayant des cours consécutifs.
    """
    return analyser_changements_salles(
        events,
        cours,
        salles,
        _enseignants_de_l_evenement,
        Redaction("[Stabilité salles]", _designer_enseignant),
        enseignants_concernes(e for c in cours for e in c.enseignants),
    )
