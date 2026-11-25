"""
Tests de la préférence flexible « Éviter les trous pour les groupes » (USE_PREF_EVITER_TROUS).

1. Fonctionnement de compactage :
   - Cherche à coller les cours d'un groupe pour éviter les heures creuses (trous).
2. Fonctionnement flexible (soft constraint / best-effort) :
   - Si les disponibilités des enseignants ou des salles forcent un trou dans la journée,
     le solveur place les cours malgré le trou sans faire échouer la génération (« fait sans »).
3. Ne pénalise pas les groupes n'ayant qu'un cours ou aucun cours.
4. Ne pénalise pas la pause déjeuner réglementaire (12h-13h30).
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
from optimisation.eviter_trous import analyser_trous_groupes
from orchestration.options import Options

ENS_DUPOND = Enseignant(1, "DUP", "Dupond", "Jean")
ENS_MARTIN = Enseignant(2, "MAR", "Martin", "Paul")
GROUPE_G1 = Groupe(1, "BUT1 G1", 20, type=TypeGroupe.GROUPE)
SALLE_A = Salle(1, "101", 30, 0, 30)
SALLE_B = Salle(2, "102", 30, 0, 30)


def cours_groupe(id_cours: int, enseignant: Enseignant, duree: float = 2.0) -> Cours:
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", f"Matiere {id_cours}"),
        [GROUPE_G1],
        TypeCours.TD,
        [enseignant],
        duree,
    )


def test_eviter_trous_place_les_cours_consecutifs_pour_le_groupe() -> None:
    # Deux cours de 2h pour le même groupe le lundi (tous les autres jours bloqués)
    # Le solveur doit placer c1 et c2 de façon consécutive (ex: 08:00-10:00 et 10:00-12:00) pour avoir 0 trou
    indispos_ens: list[IndisponibiliteEnseignant] = []
    for jour in [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]:
        indispos_ens.append(
            IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, jour, "08:00", "19:30")
        )
        indispos_ens.append(
            IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, jour, "08:00", "19:30")
        )

    # Sur le lundi, les après-midis sont également bloqués
    indispos_ens.append(
        IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, Jour.LUNDI, "12:00", "19:30")
    )
    indispos_ens.append(
        IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, Jour.LUNDI, "12:00", "19:30")
    )

    c1 = cours_groupe(1, ENS_DUPOND, duree=1.5)
    c2 = cours_groupe(2, ENS_MARTIN, duree=1.5)

    resultat = do_generation(
        [c1, c2],
        [SALLE_A, SALLE_B],
        indispos_ens,
        [],
        constraints={"USE_PREF_EVITER_TROUS": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2

    evts = sorted(resultat["events"], key=lambda e: e["startTime"])
    # Le deuxième cours commence immédiatement à la fin du premier : aucun trou
    assert evts[0]["endTime"] == evts[1]["startTime"]


def test_eviter_trous_est_flexible_et_place_avec_trou_si_force() -> None:
    # L'enseignant 1 est disponible à 08:00-10:00 le lundi
    # L'enseignant 2 n'est disponible qu'à 15:30-17:30 le lundi
    # Tous les autres créneaux sont bloqués
    # Le solveur DOIT placer les deux cours malgré le trou (best worker)
    indispos: list[IndisponibiliteEnseignant] = []
    for jour in [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]:
        indispos.append(
            IndisponibiliteEnseignant(len(indispos), ENS_DUPOND.code, jour, "08:00", "19:30")
        )
        indispos.append(
            IndisponibiliteEnseignant(len(indispos), ENS_MARTIN.code, jour, "08:00", "19:30")
        )

    # Lundi : DUPOND uniquement libre de 08:00 à 10:00
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_DUPOND.code, Jour.LUNDI, "10:00", "19:30")
    )
    # Lundi : MARTIN uniquement libre de 15:30 à 17:30
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_MARTIN.code, Jour.LUNDI, "08:00", "15:30")
    )
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_MARTIN.code, Jour.LUNDI, "17:30", "19:30")
    )

    c1 = cours_groupe(1, ENS_DUPOND, duree=2.0)
    c2 = cours_groupe(2, ENS_MARTIN, duree=2.0)

    resultat = do_generation(
        [c1, c2],
        [SALLE_A, SALLE_B],
        indispos,
        [],
        constraints={"USE_PREF_EVITER_TROUS": True},
    )

    # La contrainte flexible ne fait pas échouer la génération
    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2


def test_analyser_trous_groupes_remonte_le_bilan() -> None:
    c1 = cours_groupe(1, ENS_DUPOND, duree=2.0)
    c2 = cours_groupe(2, ENS_MARTIN, duree=2.0)

    events = [
        {
            "slotId": 1,
            "dayIndex": 0,
            "startIndex": 0,
            "duration": 4,
            "startTime": "08:00",
            "endTime": "10:00",
        },
        {
            "slotId": 2,
            "dayIndex": 0,
            "startIndex": 6,
            "duration": 4,
            "startTime": "11:00",
            "endTime": "13:00",
        },
    ]

    messages = analyser_trous_groupes(events, [c1, c2])
    # Il y a 2 créneaux libres (10:00 et 10:30) entre c1 et c2
    assert any("Bilan best-effort" in m for m in messages)
    assert any("2 créneau(x) de 30 min de trou" in m for m in messages)


def test_options_trou_tolere_lit_parametres() -> None:
    assert Options.depuis_demande(None).trou_tolere_creneaux == 0
    assert (
        Options.depuis_demande(None, parametres={"maxToleratedGapMinutes": 30}).trou_tolere_creneaux
        == 1
    )
    assert (
        Options.depuis_demande(None, parametres={"maxToleratedGapMinutes": 60}).trou_tolere_creneaux
        == 2
    )
    assert (
        Options.depuis_demande(
            None, parametres={"maxToleratedGapMinutes": -10}
        ).trou_tolere_creneaux
        == 0
    )


def test_tolerance_trou_ignore_un_trou_dans_le_seuil() -> None:
    # DUPOND : disponible uniquement lundi 08:00-10:00
    # MARTIN : disponible uniquement lundi 10:30-12:00 (trou forcé de 30 min entre 10:00 et 10:30)
    indispos = []
    for jour in (Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI):
        indispos.append(
            IndisponibiliteEnseignant(len(indispos), ENS_DUPOND.code, jour, "08:00", "19:30")
        )
        indispos.append(
            IndisponibiliteEnseignant(len(indispos), ENS_MARTIN.code, jour, "08:00", "19:30")
        )
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_DUPOND.code, Jour.LUNDI, "10:00", "19:30")
    )
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_MARTIN.code, Jour.LUNDI, "08:00", "10:30")
    )
    indispos.append(
        IndisponibiliteEnseignant(len(indispos), ENS_MARTIN.code, Jour.LUNDI, "12:00", "19:30")
    )

    c1 = cours_groupe(1, ENS_DUPOND, duree=2.0)
    c2 = cours_groupe(2, ENS_MARTIN, duree=1.5)

    constraints = {
        "USE_CONSTRAINT_SATURDAY": True,
        "USE_CONSTRAINT_INDISPO_TEACHERS": True,
        "USE_PREF_EVITER_TROUS": True,
        "USE_PREF_EVITER_TROUS_ENSEIGNANT": False,
        "USE_PREF_CM_BEFORE_TD_TP": False,
        "USE_PREF_TEACHER_FEW_DAYS": False,
        "USE_PREF_17_19H": False,
        "USE_PREF_THURSDAY_AFTERNOON": False,
    }

    res_sans_tol = do_generation(
        [c1, c2],
        [SALLE_A, SALLE_B],
        indispos,
        [],
        constraints=constraints,
        parametres={"maxToleratedGapMinutes": 0},
    )
    res_avec_tol = do_generation(
        [c1, c2],
        [SALLE_A, SALLE_B],
        indispos,
        [],
        constraints=constraints,
        parametres={"maxToleratedGapMinutes": 30},
    )

    assert res_sans_tol["errors"] == []
    assert res_avec_tol["errors"] == []
    # L'objectif total compte aussi d'autres pénalités (surplus de places en salle) : seul le score
    # de la préférence des trous dit si le trou de 30 min est pénalisé.
    assert res_sans_tol["preferenceScores"]["USE_PREF_EVITER_TROUS"]["count"] == 1
    assert res_avec_tol["preferenceScores"]["USE_PREF_EVITER_TROUS"]["count"] == 0
