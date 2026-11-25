"""
Cours en autonomie (SAÉ, Portfolio) : un cours dont l'enseignement l'autorise est placé sans
enseignant s'il n'en a pas, ou si son enseignant a atteint ses heures. L'enseignant reste prioritaire.
"""

from __future__ import annotations

import contextlib
import io
from typing import Any

from test_generation_baseline import SALLE

from generation import do_generation, jours
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from tests.categories import ENSEIGNANT_CHERCHEUR

ENSEIGNANT = Enseignant(5, "ABC", "Nom", "Prénom")


def sae(
    id_cours: int,
    enseignant: Enseignant | None = ENSEIGNANT,
    duree: float = 1.5,
    autonomie: bool = True,
    **champs: Any,
) -> Cours:
    """Un TD de SAÉ du groupe G1 ; `autonomie` : l'enseignement autorise un cours sans enseignant."""
    groupe = Groupe(11, "BUT1 G1", 25, type=TypeGroupe.GROUPE, promotion_id=3)
    return Cours(
        id_cours,
        Matiere(100, "S1.01", "SAÉ 1.01"),
        [groupe],
        TypeCours.TD,
        [enseignant] if enseignant else [],
        duree,
        autonomie_possible=autonomie,
        **champs,
    )


def generer(
    liste: list[Cours], indispos: list[IndisponibiliteEnseignant] | None = None
) -> dict[str, Any]:
    with contextlib.redirect_stdout(io.StringIO()):
        return do_generation(liste, [SALLE], indispos or [], [], None)


def par_cours(resultat: dict[str, Any]) -> dict[int, dict[str, Any]]:
    return {e["slotId"]: e for e in resultat["events"]}


def test_un_cours_sans_enseignant_est_place_en_autonomie() -> None:
    resultat = generer([sae(1, enseignant=None)])

    assert resultat["errors"] == []
    [evenement] = resultat["events"]
    assert evenement["teacherIds"] == []
    assert evenement["isAutonomous"] is True


def test_sans_l_autorisation_un_cours_sans_enseignant_reste_en_attente() -> None:
    resultat = generer([sae(1, enseignant=None, autonomie=False)])

    assert resultat["events"] == []
    assert [e["slotId"] for e in resultat["errors"]] == [1]


def test_l_enseignant_reste_prioritaire_meme_sur_un_creneau_moins_bon() -> None:
    # L'enseignant n'est libre que le jeudi après-midi, que les préférences évitent : le cours
    # reste avec lui plutôt que de passer en autonomie à un meilleur moment.
    occupe = [
        IndisponibiliteEnseignant(i, "ABC", jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ] + [IndisponibiliteEnseignant(9, "ABC", Jour.JEUDI, "08:00", "13:30")]

    [evenement] = generer([sae(1)], occupe)["events"]

    assert evenement["teacherIds"] == [5]
    assert evenement["isAutonomous"] is False
    assert jours[evenement["dayIndex"]] == Jour.JEUDI


def test_un_enseignant_a_son_quota_hebdomadaire_laisse_le_cours_en_autonomie() -> None:
    # 8 cours de 2 h pour un enseignant-chercheur limité à 15 h : 7 avec lui, le 8e en autonomie.
    chercheur = Enseignant(9, "RCH", "Nom", "Prénom", **ENSEIGNANT_CHERCHEUR)
    liste = [sae(i, enseignant=chercheur, duree=2.0) for i in range(1, 9)]

    resultat = generer(liste)

    assert resultat["errors"] == []
    avec, sans = [], []
    for evenement in resultat["events"]:
        (avec if evenement["teacherIds"] else sans).append(evenement)
    assert len(avec) == 7
    assert len(sans) == 1
    assert sans[0]["isAutonomous"] is True


def test_un_enseignant_au_bout_de_ses_heures_sur_la_ressource_laisse_le_cours_en_autonomie() -> (
    None
):
    # 3 h prévues pour lui sur cette ressource et ce type : 2 cours de 1 h 30 avec lui, le 3e sans.
    liste = [sae(i, heures_max_par_enseignant={5: 3.0}) for i in range(1, 4)]

    resultat = generer(liste)

    assert resultat["errors"] == []
    assert sorted(len(e["teacherIds"]) for e in resultat["events"]) == [0, 1, 1]


def test_une_evaluation_n_est_jamais_mise_en_autonomie() -> None:
    resultat = generer([sae(1, enseignant=None, est_evaluation=True)])

    assert resultat["events"] == []
    assert [e["slotId"] for e in resultat["errors"]] == [1]


def test_un_cours_autonome_coche_a_la_main_le_reste() -> None:
    [evenement] = generer([sae(1, enseignant=None, autonomie=False, is_autonomous=True)])["events"]

    assert evenement["teacherIds"] == []
    assert evenement["isAutonomous"] is True


def _groupe_avec_deux_sous_groupes(effectif_sg: int = 14) -> tuple[Groupe, Groupe, Groupe]:
    g1a = Groupe(
        101, "BUT1 G1A", effectif_sg, [], TypeGroupe.SOUS_GROUPE, promotion_id=3, group_id=11
    )
    g1b = Groupe(
        102, "BUT1 G1B", effectif_sg, [], TypeGroupe.SOUS_GROUPE, promotion_id=3, group_id=11
    )
    g1 = Groupe(11, "BUT1 G1", effectif_sg * 2, [g1a, g1b], TypeGroupe.GROUPE, promotion_id=3)
    return g1, g1a, g1b


def test_td_autonome_sans_prof_reste_td_quand_une_salle_suffit() -> None:
    g1, _, _ = _groupe_avec_deux_sous_groupes(14)
    td = Cours(
        1,
        Matiere(201, "5A.02", "SAÉ libre"),
        [g1],
        TypeCours.TD,
        [],
        2.0,
        is_autonomous=True,
        autonomie_possible=True,
    )
    grande_salle = Salle(10, "A101", 30, 0, 30)
    petite_salle = Salle(11, "B101", 16, 16, 16)

    with contextlib.redirect_stdout(io.StringIO()):
        resultat = do_generation([td], [grande_salle, petite_salle], [], [], None)

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["type"] == "TD"
    assert resultat["events"][0]["groupId"] == 11
    assert resultat["events"][0]["subgroupId"] is None


def test_td_autonome_sans_prof_est_casse_en_deux_tp_si_salles_trop_petites() -> None:
    g1, g1a, g1b = _groupe_avec_deux_sous_groupes(14)  # TD = 28 pers, TP = 14 pers chacun
    td = Cours(
        1,
        Matiere(201, "5A.02", "SAÉ libre"),
        [g1],
        TypeCours.TD,
        [],
        2.0,
        is_autonomous=True,
        autonomie_possible=True,
    )
    # Aucune salle de 28 places : seules 2 salles de 16 places existent -> le TD doit être cassé en 2 TP
    salle_tp_1 = Salle(11, "B101", 16, 16, 16)
    salle_tp_2 = Salle(12, "B102", 16, 16, 16)

    with contextlib.redirect_stdout(io.StringIO()):
        resultat = do_generation([td], [salle_tp_1, salle_tp_2], [], [], None)

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2
    assert all(e["type"] == "TP" for e in resultat["events"])
    assert all(e["isAutonomous"] is True for e in resultat["events"])
    assert {e["subgroupId"] for e in resultat["events"]} == {g1a.id, g1b.id}


def test_td_autonome_avec_prof_n_est_jamais_casse_en_tp() -> None:
    g1, _, _ = _groupe_avec_deux_sous_groupes(14)  # TD = 28 pers
    td_avec_prof = Cours(
        1,
        Matiere(202, "5A.01", "Cours encadré"),
        [g1],
        TypeCours.TD,
        [ENSEIGNANT],
        2.0,
        is_autonomous=True,
        autonomie_possible=True,
    )
    # Salles trop petites pour le TD entier (28 > 16) : comme un prof est attribué, pas de split en TP
    salle_tp_1 = Salle(11, "B101", 16, 16, 16)
    salle_tp_2 = Salle(12, "B102", 16, 16, 16)

    with contextlib.redirect_stdout(io.StringIO()):
        resultat = do_generation([td_avec_prof], [salle_tp_1, salle_tp_2], [], [], None)

    assert resultat["events"] == []
    assert len(resultat["errors"]) == 1


def test_td_autonome_garde_une_seule_salle_en_cas_de_penurie_de_salles() -> None:
    # Une seule salle de 30 places : si le TD autonome était cassé en 2 TP, les deux cours ne
    # tiendraient pas en parallèle sur le seul créneau disponible de la semaine.
    g1, _, _ = _groupe_avec_deux_sous_groupes(14)
    g2 = Groupe(22, "BUT1 G2", 28, [], TypeGroupe.GROUPE, promotion_id=3)
    td_autonome = Cours(
        1,
        Matiere(201, "5A.02", "SAÉ libre"),
        [g1],
        TypeCours.TD,
        [],
        2.0,
        is_autonomous=True,
        autonomie_possible=True,
    )
    td_autre = Cours(
        2,
        Matiere(203, "R1.01", "Autre TD"),
        [g2],
        TypeCours.TD,
        [ENSEIGNANT],
        2.0,
    )
    # Enseignant disponible uniquement lundi 08:00-10:00, salle unique disponible lundi 08:00-12:00
    indispos = [IndisponibiliteEnseignant(1, "ABC", Jour.LUNDI, "10:00", "19:30")] + [
        IndisponibiliteEnseignant(2 + i, "ABC", jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]
    salle_unique = Salle(10, "A101", 30, 0, 30)

    with contextlib.redirect_stdout(io.StringIO()):
        resultat = do_generation([td_autonome, td_autre], [salle_unique], indispos, [], None)

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2
    ev_1 = next(e for e in resultat["events"] if e["slotId"] == 1)
    assert ev_1["type"] == "TD"
