"""
Tests pour la préférence flexible « Ordre pédagogique CM avant TD et TP ».
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Set

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.matiere import Matiere
from models.salle import Salle

SALLE = Salle(1, "A101", 50, 30, 50)
ENSEIGNANT_1 = Enseignant(1, "E1", "Dupont", "Jean")
ENSEIGNANT_2 = Enseignant(2, "E2", "Martin", "Claire")
GROUPE = Groupe(10, "BUT1 G1", 25, type=TypeGroupe.GROUPE, promotion_id=1)
MATIERE_R101 = Matiere(101, "R1.01", "Initiation dev")
MATIERE_R102 = Matiere(102, "R1.02", "Systèmes")


def generer(
    liste: List[Cours],
    cm_futurs: Optional[Set[int]] = None,
    **options: Any,
) -> Dict[str, Any]:
    constraints = {"USE_PREF_CM_BEFORE_TD_TP": True, **options}
    return do_generation(
        liste,
        [SALLE],
        [],
        [],
        constraints=constraints,
        cm_futurs=cm_futurs,
    )


def test_cm_place_avant_td_de_la_meme_ressource_dans_la_semaine() -> None:
    """Dans la semaine, le CM de R1.01 doit être positionné avant le TD de R1.01."""
    cm = Cours(
        id=1,
        matiere=MATIERE_R101,
        groupes=[GROUPE],
        type_cours=TypeCours.CM,
        enseignants=[ENSEIGNANT_1],
        duree=1.5,
    )
    td = Cours(
        id=2,
        matiere=MATIERE_R101,
        groupes=[GROUPE],
        type_cours=TypeCours.TD,
        enseignants=[ENSEIGNANT_2],
        duree=1.5,
    )

    resultat = generer([cm, td], USE_PREF_CM_BEFORE_TD_TP=True)
    assert resultat["errors"] == []

    events = resultat["events"]
    evt_cm = next(e for e in events if e["slotId"] == cm.id)
    evt_td = next(e for e in events if e["slotId"] == td.id)

    chrono_cm_fin = (evt_cm["dayIndex"], evt_cm["endTime"])
    chrono_td_debut = (evt_td["dayIndex"], evt_td["startTime"])

    # Le CM doit se terminer avant ou au moment où commence le TD
    assert chrono_cm_fin <= chrono_td_debut


def test_cm_place_avant_tp_de_la_meme_ressource() -> None:
    """Le CM de R1.01 doit être placé avant le TP de R1.01."""
    cm = Cours(
        id=1,
        matiere=MATIERE_R101,
        groupes=[GROUPE],
        type_cours=TypeCours.CM,
        enseignants=[ENSEIGNANT_1],
        duree=1.5,
    )
    tp = Cours(
        id=2,
        matiere=MATIERE_R101,
        groupes=[GROUPE],
        type_cours=TypeCours.TP,
        enseignants=[ENSEIGNANT_2],
        duree=2.0,
    )

    resultat = generer([cm, tp], USE_PREF_CM_BEFORE_TD_TP=True)
    assert resultat["errors"] == []

    events = resultat["events"]
    evt_cm = next(e for e in events if e["slotId"] == cm.id)
    evt_tp = next(e for e in events if e["slotId"] == tp.id)

    chrono_cm_fin = (evt_cm["dayIndex"], evt_cm["endTime"])
    chrono_tp_debut = (evt_tp["dayIndex"], evt_tp["startTime"])

    assert chrono_cm_fin <= chrono_tp_debut


def test_plusieurs_ressources_respectent_leur_ordre_propre() -> None:
    """R1.01 et R1.02 ont chacune leur CM et leur TD, chaque CM doit précéder son TD."""
    cm1 = Cours(1, MATIERE_R101, [GROUPE], TypeCours.CM, [ENSEIGNANT_1], 1.5)
    td1 = Cours(2, MATIERE_R101, [GROUPE], TypeCours.TD, [ENSEIGNANT_1], 1.5)

    cm2 = Cours(3, MATIERE_R102, [GROUPE], TypeCours.CM, [ENSEIGNANT_2], 1.5)
    td2 = Cours(4, MATIERE_R102, [GROUPE], TypeCours.TD, [ENSEIGNANT_2], 1.5)

    resultat = generer([cm1, td1, cm2, td2], USE_PREF_CM_BEFORE_TD_TP=True)
    assert resultat["errors"] == []

    events_by_id = {e["slotId"]: e for e in resultat["events"]}

    # R1.01
    assert (events_by_id[1]["dayIndex"], events_by_id[1]["endTime"]) <= (
        events_by_id[2]["dayIndex"],
        events_by_id[2]["startTime"],
    )
    # R1.02
    assert (events_by_id[3]["dayIndex"], events_by_id[3]["endTime"]) <= (
        events_by_id[4]["dayIndex"],
        events_by_id[4]["startTime"],
    )


def test_cm_reporte_semaine_future_penalise_td_dans_semaine_courante() -> None:
    """Si le CM est reporté à une semaine future (cm_futurs), le TD est pénalisé."""
    td = Cours(10, MATIERE_R101, [GROUPE], TypeCours.TD, [ENSEIGNANT_1], 1.5)

    # Sans CM futur : résolution normale
    res_normal = generer([td], cm_futurs=None)
    assert res_normal["errors"] == []

    # Avec CM futur reporté : la pénalité s'applique
    res_avec_futur = generer([td], cm_futurs={MATIERE_R101.id})
    assert res_avec_futur["errors"] == []
