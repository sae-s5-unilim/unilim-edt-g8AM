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
