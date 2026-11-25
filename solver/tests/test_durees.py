"""
Le solveur réserve des créneaux de 30 minutes : une durée qui n'est pas un multiple de 30 minutes
est arrondie au créneau supérieur, jamais tronquée. Durée minimale d'un cours : 30 minutes.
"""

from __future__ import annotations

import datetime

import pytest

from generation import do_generation, duree_en_creneaux
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe
from models.matiere import Matiere
from models.salle import Salle


@pytest.mark.parametrize(
    ("minutes", "creneaux"),
    [(30, 1), (45, 2), (50, 2), (60, 2), (75, 3), (90, 3), (120, 4), (150, 5), (20, 1), (1, 1)],
)
def test_une_duree_est_arrondie_au_creneau_superieur(minutes: int, creneaux: int) -> None:
    # Les durées arrivent en heures décimales (minutes / 60) depuis `repository.load_courses`.
    assert duree_en_creneaux(minutes / 60) == creneaux


@pytest.mark.parametrize("heures", [0, -1.0])
def test_une_duree_nulle_ou_negative_ne_reserve_rien(heures: float) -> None:
    assert duree_en_creneaux(heures) == 0


def minutes_entre(debut: str, fin: str) -> int:
    fmt = "%H:%M"
    return int(
        (
            datetime.datetime.strptime(fin, fmt) - datetime.datetime.strptime(debut, fmt)
        ).total_seconds()
        // 60
    )


def generer(minutes: int):
    groupe = Groupe(1, "BUT1 G1", 20)
    enseignant = Enseignant(1, "ABC", "Nom", "Prénom")
    cours = Cours(
        1, Matiere(1, "R101", "Réseaux"), [groupe], TypeCours.TD, [enseignant], minutes / 60
    )
    return do_generation(
        [cours],
        [Salle(1, "A101", 30, 0, 30)],
        [],
        [],
        constraints={"USE_CONSTRAINT_SATURDAY": True},
    )


def test_un_cours_de_45_minutes_occupe_une_heure_dans_le_solveur() -> None:
    event = generer(45)["events"][0]
    assert minutes_entre(event["startTime"], event["endTime"]) == 60


def test_un_cours_de_20_minutes_occupe_au_minimum_30_minutes() -> None:
    event = generer(20)["events"][0]
    assert minutes_entre(event["startTime"], event["endTime"]) == 30


def test_une_duree_nulle_remonte_une_erreur_explicite() -> None:
    resultat = generer(0)

    assert resultat["events"] == []
    assert [e["code"] for e in resultat["errors"]] == ["INVALID_DURATION"]
    assert "durée" in resultat["errors"][0]["reason"].lower()
