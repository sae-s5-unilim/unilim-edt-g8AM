"""Pause déjeuner réglée par année (#232) et fermeture du samedi à 13:00."""

from __future__ import annotations

from typing import List

from generation import do_generation
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from test_generation_baseline import ENSEIGNANT, SALLE, cours

SAMEDI = 5


def _bloquer(*jours_bloques: Jour) -> List[IndisponibiliteEnseignant]:
    return [
        IndisponibiliteEnseignant(i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(jours_bloques)
    ]


def test_aucun_cours_ne_chevauche_la_pause_de_l_annee() -> None:
    # Le lundi, l'enseignant n'est libre que de 11:00 à 15:00 : un cours de 1 h 30 ne tient
    # qu'en dehors de la pause 12:00-13:30, donc à 13:30.
    indispos = _bloquer(Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI) + [
        IndisponibiliteEnseignant(10, ENSEIGNANT.code, Jour.LUNDI, "08:00", "11:00"),
        IndisponibiliteEnseignant(11, ENSEIGNANT.code, Jour.LUNDI, "15:00", "19:30"),
    ]

    [evenement] = do_generation([cours(1)], [SALLE], indispos, [], {}, pause=("12:00", "13:30"))["events"]

    assert evenement["startTime"] == "13:30"


def test_la_pause_reglee_sur_l_annee_est_celle_du_solveur() -> None:
    # Même situation, mais l'année a une pause de 12:30 à 14:00 : seul 11:00 reste possible.
    indispos = _bloquer(Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI) + [
        IndisponibiliteEnseignant(10, ENSEIGNANT.code, Jour.LUNDI, "08:00", "11:00"),
        IndisponibiliteEnseignant(11, ENSEIGNANT.code, Jour.LUNDI, "15:00", "19:30"),
    ]

    [evenement] = do_generation([cours(1)], [SALLE], indispos, [], {}, pause=("12:30", "14:00"))["events"]

    assert evenement["startTime"] == "11:00"


def test_le_samedi_ferme_a_13h_sans_pause() -> None:
    # Seul le samedi est ouvert, à partir de 11:30 : le cours de 1 h 30 finit à 13:00, sur la pause
    # des autres jours mais pas après la fermeture du samedi.
    indispos = _bloquer(Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI) + [
        IndisponibiliteEnseignant(10, ENSEIGNANT.code, Jour.SAMEDI, "08:00", "11:30"),
    ]

    resultat = do_generation(
        [cours(1)], [SALLE], indispos, [], {"USE_CONSTRAINT_SATURDAY": False}
    )

    [evenement] = resultat["events"]
    assert (evenement["dayIndex"], evenement["startTime"], evenement["endTime"]) == (SAMEDI, "11:30", "13:00")
