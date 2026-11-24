"""
Tests du choix automatique d'un enseignant par le solveur pour les créneaux sans enseignant.

Quand un créneau prévisionnel n'a pas d'enseignant assigné (et n'est pas en autonomie),
le solveur choisit un enseignant parmi les enseignants autorisés pour ce type de cours,
en respectant :
- leurs indisponibilités strictes et flexibles,
- le non-chevauchement (un enseignant ne peut pas être à deux endroits en même temps),
- leur limite hebdomadaire d'heures (selon statut),
- leurs heures prévues sur l'enseignement si spécifiées.
"""

from __future__ import annotations

from typing import Any, Dict, List

import pytest

from generation import do_generation, jours
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from tests.categories import ENSEIGNANT, ENSEIGNANT_CHERCHEUR
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle

SALLE_1 = Salle(1, "B101", 30, 0, 30)
SALLE_2 = Salle(2, "B102", 30, 0, 30)
MATIERE = Matiere(10, "R101", "Développement")

ENS_ALICE = Enseignant(1, "ALC", "Alice", "Dupont", **ENSEIGNANT)
ENS_BOB = Enseignant(2, "BOB", "Bob", "Martin", **ENSEIGNANT)
ENS_CHERCHEUR = Enseignant(3, "RCH", "Chercheur", "Curie", **ENSEIGNANT_CHERCHEUR)


def cours_sans_prof(
    id_cours: int,
    candidats: List[Enseignant],
    duree: float = 2.0,
    is_autonomous: bool = False,
    heures_max: Dict[int, float] | None = None,
    **placement: Any,
) -> Cours:
    groupe = Groupe(id_cours, f"BUT1 G{id_cours}", 25, type=TypeGroupe.GROUPE, promotion_id=1)
    return Cours(
        id_cours,
        MATIERE,
        [groupe],
        TypeCours.TD,
        [],
        duree,
        is_autonomous=is_autonomous,
        enseignants_possibles=candidats,
        heures_max_par_enseignant=heures_max,
        **placement,
    )


def test_choix_enseignant_parmi_candidats() -> None:
    """Un cours sans enseignant avec 2 candidats reçoit exactement l'un des deux."""
    c = cours_sans_prof(1, [ENS_ALICE, ENS_BOB])

    resultat = do_generation([c], [SALLE_1], [], [])

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    event = resultat["events"][0]
    assert len(event["teacherIds"]) == 1
    assert event["teacherIds"][0] in [ENS_ALICE.id, ENS_BOB.id]


def test_choix_enseignant_respecte_indisponibilite_stricte() -> None:
    """L'enseignant choisi doit être disponible sur le créneau retenu."""
    # Alice est indisponible toute la semaine sauf le lundi 08:00-10:00.
    # Bob est indisponible le lundi toute la journée, mais libre le reste de la semaine.
    indispos_alice = [
        IndisponibiliteEnseignant(100 + i, "ALC", jour, "08:00", "19:30")
        for i, jour in enumerate([Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI])
    ]
    indispos_bob = [
        IndisponibiliteEnseignant(200, "BOB", Jour.LUNDI, "08:00", "19:30"),
    ]

    # Cours forcé le lundi matin via id_jour et heure_debut dans les options ou via indispos
    # Si le seul créneau libre pour placer le cours est le lundi 08:00-10:00 (en bloquant mardi-vendredi pour les salles)
    # alors seule Alice peut être choisie.
    indispos_salle = [
        # Salle bloquée du mardi au samedi
        IndisponibiliteEnseignant(300 + i, "B101", jour, "08:00", "19:30")
        for i, jour in enumerate([Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI])
    ]
    from models.indispo import IndisponibiliteSalle

    indispos_salle_obj = [
        IndisponibiliteSalle(300 + i, "B101", jour, "08:00", "19:30")
        for i, jour in enumerate([Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI])
    ]

    c = cours_sans_prof(1, [ENS_ALICE, ENS_BOB], duree=2.0)
    resultat = do_generation(
        [c],
        [SALLE_1],
        indispos_alice + indispos_bob,
        indispos_salle_obj,
    )

    assert resultat["errors"] == []
    event = resultat["events"][0]
    assert event["dayIndex"] == 0  # Lundi
    assert event["teacherIds"] == [ENS_ALICE.id]


def test_deux_cours_sans_enseignant_ne_chevauchent_pas_le_meme_enseignant() -> None:
    """Deux cours en parallèle ne peuvent pas choisir le même enseignant au même moment."""
    # Un seul enseignant candidat possible pour les deux cours.
    # Deux salles disponibles, deux groupes distincts (BUT1 G1 et BUT1 G2).
    # Le lundi de 08:00 à 10:00 est le seul créneau libre de la semaine pour les salles.
    # Comme les deux cours demandent 2h et qu'il n'y a qu'un seul créneau de 2h où la salle est libre,
    # les deux cours ne peuvent pas être placés tous les deux avec le même enseignant !
    indispos_alice = [
        IndisponibiliteEnseignant(100 + i, "ALC", jour, "08:00", "19:30")
        for i, jour in enumerate([Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI])
    ] + [
        IndisponibiliteEnseignant(110, "ALC", Jour.LUNDI, "10:00", "19:30")
    ]
    # Alice n'est libre que le lundi 08:00-10:00

    c1 = cours_sans_prof(1, [ENS_ALICE], duree=2.0)
    c2 = cours_sans_prof(2, [ENS_ALICE], duree=2.0)

    resultat = do_generation([c1, c2], [SALLE_1, SALLE_2], indispos_alice, [])

    # Un seul des deux cours peut être placé avec Alice sur son créneau de 08:00-10:00
    assert len(resultat["events"]) == 1
    assert len(resultat["errors"]) == 1
    assert resultat["events"][0]["teacherIds"] == [ENS_ALICE.id]


def test_choix_enseignant_respecte_quota_heures_enseignant() -> None:
    """Un enseignant ayant atteint sa limite d'heures ne peut plus être choisi."""
    # ENS_CHERCHEUR est limité à 15h hebdomadaires (900 min).
    # Il a déjà 7 cours fixes de 2h = 14h (840 min).
    # Un nouveau cours de 2h (120 min) ne peut pas lui être attribué car 14h + 2h = 16h > 15h.
    # L'autre candidat (Bob, STAFF 35h) doit être choisi.
    slots = [
        (0, "08:00"), (0, "10:00"),
        (1, "08:00"), (1, "10:00"),
        (2, "08:00"), (2, "10:00"),
        (3, "08:00"),
    ]
    fixed_courses = [
        Cours(
            100 + i,
            MATIERE,
            [Groupe(100 + i, f"BUT2 G{i}", 20, type=TypeGroupe.GROUPE, promotion_id=2)],
            TypeCours.TD,
            [ENS_CHERCHEUR],
            2.0,
            id_jour=day,
            heure_debut=hour,
        )
        for i, (day, hour) in enumerate(slots)
    ]

    nouveau_cours = cours_sans_prof(1, [ENS_CHERCHEUR, ENS_BOB], duree=2.0)

    resultat = do_generation(fixed_courses + [nouveau_cours], [SALLE_1], [], [])

    events_by_id = {e["slotId"]: e for e in resultat["events"]}
    assert events_by_id[1]["teacherIds"] == [ENS_BOB.id]


def test_cours_en_autonomie_ne_recoit_pas_d_enseignant() -> None:
    """Un cours en autonomie n'a aucun enseignant assigné."""
    c = cours_sans_prof(1, [ENS_ALICE, ENS_BOB], is_autonomous=True)

    resultat = do_generation([c], [SALLE_1], [], [])

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["teacherIds"] == []


def test_cours_sans_enseignant_et_sans_candidats_n_est_pas_place() -> None:
    """Un cours qui n'est pas en autonomie et n'a aucun enseignant autorisé ne peut être placé."""
    c = cours_sans_prof(1, [])

    resultat = do_generation([c], [SALLE_1], [], [])

    assert len(resultat["events"]) == 0
    assert len(resultat["errors"]) == 1
    assert resultat["errors"][0]["code"] == "NO_TEACHER_AVAILABLE"


def test_preference_indisponibilite_flexible_oriente_le_choix_d_enseignant() -> None:
    """Entre un enseignant en indisponibilité flexible et un enseignant libre, le libre est choisi."""
    # Alice a une indisponibilité souhaitée (flexible) sur le créneau du lundi matin.
    # Bob est totalement disponible.
    # En limitant la résolution au lundi matin, Bob doit être choisi pour minimiser les pénalités.
    from models.indispo import IndisponibiliteSalle

    # Bloquer mardi à samedi pour les salles
    indispos_salle = [
        IndisponibiliteSalle(300 + i, "B101", jour, "08:00", "19:30")
        for i, jour in enumerate([Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI])
    ]
    # Lundi après-midi bloqué pour les salles
    indispos_salle.append(IndisponibiliteSalle(310, "B101", Jour.LUNDI, "10:00", "19:30"))

    # Alice a une indisponibilité flexible le lundi matin
    indispo_alice_flexible = [
        IndisponibiliteEnseignant(1, "ALC", Jour.LUNDI, "08:00", "10:00", nature="flexible")
    ]

    c = cours_sans_prof(1, [ENS_ALICE, ENS_BOB], duree=2.0)

    resultat = do_generation([c], [SALLE_1], indispo_alice_flexible, indispos_salle)

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["teacherIds"] == [ENS_BOB.id]


def test_respect_heures_max_specifique_enseignant_enseignement() -> None:
    """Le quota d'heures par enseignant sur une matière (teacher_teachings.hours) est respecté."""
    # Alice est limitée à 2.0 heures sur cette matière
    # Bob est limité à 10.0 heures
    heures_max = {ENS_ALICE.id: 2.0, ENS_BOB.id: 10.0}

    c1 = cours_sans_prof(1, [ENS_ALICE, ENS_BOB], duree=2.0, heures_max=heures_max)
    c2 = cours_sans_prof(2, [ENS_ALICE, ENS_BOB], duree=2.0, heures_max=heures_max)

    resultat = do_generation([c1, c2], [SALLE_1], [], [])

    assert resultat["errors"] == []
    teachers_assigned = [e["teacherIds"][0] for e in resultat["events"]]
    # Alice ne peut pas avoir les deux cours (car 2h + 2h = 4h > 2.0h max)
    assert teachers_assigned.count(ENS_ALICE.id) <= 1
