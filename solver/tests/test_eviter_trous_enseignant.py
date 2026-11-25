"""
Tests de la préférence flexible « Éviter les trous pour les enseignants »
(USE_PREF_EVITER_TROUS_ENSEIGNANT).

Même principe que « Éviter les trous pour les groupes » (`test_eviter_trous.py`), mais sur les
créneaux occupés par l'enseignant plutôt que par un groupe, et avec un poids qui dépend de sa
catégorie (`poids_trous`) : une personne venue de l'extérieur (`Enseignant.vient_de_l_exterieur`, un
vacataire par exemple) coûte plus cher qu'un permanent.

1. Fonctionnement de compactage : colle les cours d'un enseignant pour éviter les heures creuses.
2. Fonctionnement flexible (soft constraint / best-effort) : un trou forcé par les disponibilités
   ne fait pas échouer la génération (« fait sans »).
3. Le poids diffère selon le statut de l'enseignant.
"""

from __future__ import annotations

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from optimisation.eviter_trous import (
    POIDS_TROUS_ENSEIGNANT,
    POIDS_TROUS_VACATAIRE,
    analyser_trous_enseignants,
    poids_trous,
)
from tests.categories import ENSEIGNANT, ENSEIGNANT_CHERCHEUR, VACATAIRE

ENS_DUPOND = Enseignant(1, "DUP", "Dupond", "Jean")
GROUPE_G1 = Groupe(1, "BUT1 G1", 20, type=TypeGroupe.GROUPE)
GROUPE_G2 = Groupe(2, "BUT1 G2", 20, type=TypeGroupe.GROUPE)
SALLE_A = Salle(1, "101", 30, 0, 30)
SALLE_B = Salle(2, "102", 30, 0, 30)


def cours_enseignant(id_cours: int, groupe: Groupe, duree: float = 2.0) -> Cours:
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", f"Matiere {id_cours}"),
        [groupe],
        TypeCours.TD,
        [ENS_DUPOND],
        duree,
    )


def test_eviter_trous_enseignant_place_les_cours_consecutifs() -> None:
    # Deux cours de 2h pour le même enseignant, deux groupes différents, le lundi matin seulement
    # (08:00-12:00, avant la pause déjeuner ; les autres jours sont bloqués). Les deux cours
    # remplissent exactement la matinée : la seule façon d'éviter un trou est de les coller.
    # Un intervalle à cheval sur la pause déjeuner ne compterait pas comme un trou (PAUSE_INDICES)
    # et serait donc une solution tout aussi optimale : l'exclure évite un résultat ambigu.
    # La préférence « groupes » est désactivée pour isoler celle des enseignants.
    indispos: list[IndisponibiliteEnseignant] = [
        IndisponibiliteEnseignant(i, ENS_DUPOND.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_DUPOND.code, Jour.LUNDI, "12:00", "19:30")
    )

    c1 = cours_enseignant(1, GROUPE_G1, duree=2.0)
    c2 = cours_enseignant(2, GROUPE_G2, duree=2.0)

    resultat = do_generation(
        [c1, c2],
        [SALLE_A, SALLE_B],
        indispos,
        [],
        constraints={"USE_PREF_EVITER_TROUS_ENSEIGNANT": True, "USE_PREF_EVITER_TROUS": False},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2

    evts = sorted(resultat["events"], key=lambda e: e["startTime"])
    # Le deuxième cours commence immédiatement à la fin du premier : aucun trou pour l'enseignant
    assert evts[0]["endTime"] == evts[1]["startTime"]


def test_eviter_trous_enseignant_est_flexible_et_place_avec_trou_si_force() -> None:
    # Deux groupes, chacun disponible sur une plage distincte le lundi (sans recouvrement) ; les
    # autres jours sont bloqués pour l'enseignant. Un trou est donc inévitable, mais les deux cours
    # doivent quand même être placés (« fait sans »).
    indispos: list[IndisponibiliteEnseignant] = [
        IndisponibiliteEnseignant(i, ENS_DUPOND.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]
    # Lundi : seulement 08:00-10:00 et 15:30-17:30 sont libres pour l'enseignant
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_DUPOND.code, Jour.LUNDI, "10:00", "15:30")
    )
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_DUPOND.code, Jour.LUNDI, "17:30", "19:30")
    )

    c1 = cours_enseignant(1, GROUPE_G1, duree=2.0)
    c2 = cours_enseignant(2, GROUPE_G2, duree=2.0)

    resultat = do_generation(
        [c1, c2],
        [SALLE_A, SALLE_B],
        indispos,
        [],
        constraints={"USE_PREF_EVITER_TROUS_ENSEIGNANT": True, "USE_PREF_EVITER_TROUS": False},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2


def test_poids_trous_est_plus_eleve_pour_un_vacataire() -> None:
    vacataire = Enseignant(1, "VAC", "Vacataire", "Jean", **VACATAIRE)
    assert poids_trous(vacataire) == POIDS_TROUS_VACATAIRE

    for categorie in (ENSEIGNANT_CHERCHEUR, ENSEIGNANT, {}):
        permanent = Enseignant(2, "PER", "Permanent", "Paul", **categorie)
        assert poids_trous(permanent) == POIDS_TROUS_ENSEIGNANT

    assert POIDS_TROUS_VACATAIRE > POIDS_TROUS_ENSEIGNANT


def test_analyser_trous_enseignants_remonte_le_bilan() -> None:
    c1 = cours_enseignant(1, GROUPE_G1, duree=2.0)
    c2 = cours_enseignant(2, GROUPE_G2, duree=2.0)

    events = [
        {
            "slotId": 1,
            "dayIndex": 0,
            "startIndex": 0,
            "duration": 4,
            "startTime": "08:00",
            "endTime": "10:00",
            "teacherIds": [1],
        },
        {
            "slotId": 2,
            "dayIndex": 0,
            "startIndex": 6,
            "duration": 4,
            "startTime": "11:00",
            "endTime": "13:00",
            "teacherIds": [1],
        },
    ]

    messages = analyser_trous_enseignants(events, [c1, c2])

    # Il y a 2 créneaux libres (10:00 et 10:30) entre les deux cours de l'enseignant
    assert any("Bilan best-effort" in m for m in messages)
    assert any("2 créneau(x) de 30 min de trou" in m for m in messages)
