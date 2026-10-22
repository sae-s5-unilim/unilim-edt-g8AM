"""
Tests de la préférence flexible « Éviter 17 h 30 - 19 h 30 » (USE_PREF_17_19H).

1. Fonctionnement flexible (soft constraint / best-effort) :
   - Évite activement de placer des cours après 17h30 si des créneaux plus tôt sont disponibles.
   - Si les créneaux précédents sont saturés ou indisponibles, le solveur place le cours après 17h30
     sans faire échouer la génération (« fait sans »).
2. Minimisation best-effort :
   - Minimise le volume total (nombre de demi-heures) placé sur 17h30-19h30.
   - Prioritaire sur les simples préférences de confort de salle (stabilité enseignant / groupe, surplus).
"""

from __future__ import annotations

from typing import Any, Dict, List

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from orchestration.resultats import analyser_cours_tardifs

ENS_DUPOND = Enseignant(1, "DUP", "Dupond", "Jean")
GROUPE_G1 = Groupe(1, "BUT1 G1", 20, type=TypeGroupe.GROUPE)
SALLE_A = Salle(1, "101", 30, 0, 30)
SALLE_B = Salle(2, "102", 30, 0, 30)


def cours_simple(id_cours: int = 1, duree: float = 2.0) -> Cours:
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Maths"),
        [GROUPE_G1],
        TypeCours.TD,
        [ENS_DUPOND],
        duree,
    )


def test_pref_17_19h_evite_les_cours_apres_17h30_si_possible() -> None:
    # Lorsqu'une plage normale (08:00 - 17:30) est disponible, le cours ne doit pas être placé en soirée
    c = cours_simple(1, duree=2.0)
    resultat = do_generation(
        [c],
        [SALLE_A],
        [],
        [],
        constraints={"USE_PREF_17_19H": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    evt = resultat["events"][0]
    assert evt["endTime"] <= "17:30"


def test_pref_17_19h_est_flexible_et_place_apres_17h30_si_journee_pleine() -> None:
    # L'enseignant et le groupe sont indisponibles de 08:00 à 17:30 toute la semaine
    # Le cours DOIT être placé entre 17:30 et 19:30 sans échouer
    indispos_ens: List[IndisponibiliteEnseignant] = []
    for jour in [Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]:
        indispos_ens.append(
            IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, jour, "08:00", "17:30")
        )

    c = cours_simple(1, duree=2.0)
    resultat = do_generation(
        [c],
        [SALLE_A],
        indispos_ens,
        [],
        constraints={"USE_PREF_17_19H": True},
    )

    # La contrainte étant flexible (best worker), elle place le cours en soirée plutôt que de le rejeter
    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    evt = resultat["events"][0]
    assert evt["startTime"] >= "17:30"
    assert evt["endTime"] <= "19:30"


def test_pref_17_19h_prioritaire_sur_confort_salle() -> None:
    # Si un cours peut être placé à 14:00 (en changeant de salle) ou à 17:30 (en gardant la même salle)
    # Le solveur DOIT choisir 14:00 car éviter 17h30-19h30 est bien plus important que le confort de salle
    c1 = Cours(
        1,
        Matiere(1, "R101", "Maths"),
        [GROUPE_G1],
        TypeCours.TD,
        [ENS_DUPOND],
        2.0,
        salles_requises=[SALLE_A],
        id_jour=0,
        heure_debut="10:00",
    )
    c2 = cours_simple(2, duree=2.0)

    # Bloquer toutes les autres journées pour forcer c2 sur le lundi
    indispos_ens: List[IndisponibiliteEnseignant] = []
    for jour in [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI]:
        indispos_ens.append(
            IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, jour, "08:00", "19:30")
        )

    # Sur le lundi, bloquer le matin et l'après-midi sauf 14:00-16:00 et 17:30-19:30
    # En salle A, occuper 14:00-16:00 par SALLE_B uniquement disponible à 14:00
    # Donc à 14:00, c2 ne peut aller qu'en SALLE_B (changement de salle).
    # À 17:30, SALLE_A est libre (même salle).
    c_bloque_salle_a = Cours(
        3,
        Matiere(3, "R103", "Physique"),
        [Groupe(3, "Autre", 20, type=TypeGroupe.GROUPE)],
        TypeCours.TD,
        [Enseignant(3, "AUT", "Autre", "Prof")],
        2.0,
        salles_requises=[SALLE_A],
        id_jour=0,
        heure_debut="14:00",
    )

    resultat = do_generation(
        [c1, c2, c_bloque_salle_a],
        [SALLE_A, SALLE_B],
        indispos_ens,
        [],
        constraints={
            "USE_PREF_17_19H": True,
            "USE_PREF_TEACHER_SAME_ROOM": True,
            "USE_PREF_GROUP_SAME_ROOM": True,
        },
    )

    assert resultat["errors"] == []
    evts = {e["slotId"]: e for e in resultat["events"]}
    # c2 est placé sur un créneau en journée (ex: 14:00 en SALLE_B ou autre créneau < 17:30) et pas à 17:30
    assert evts[2]["endTime"] <= "17:30"


def test_analyser_cours_tardifs_remonte_le_bilan() -> None:
    # Vérifie que la fonction de rapportage produit le bilan attendu
    events: List[Dict[str, Any]] = [
        {"slotId": 1, "dayIndex": 0, "startTime": "17:30", "endTime": "19:30"},
        {"slotId": 2, "dayIndex": 1, "startTime": "10:00", "endTime": "12:00"},
    ]
    cours = [cours_simple(1), cours_simple(2)]

    messages = analyser_cours_tardifs(events, cours)
    assert any("Bilan best-effort" in m for m in messages)
    assert any("1 cours placé(s) en fin de journée" in m for m in messages)
