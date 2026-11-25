"""
Cas minimaux de vérification pour `do_generation` avec un enseignant, un groupe, une salle.

Vérifications demandées :
- Chevauchements (deux cours d'un même enseignant, d'un même groupe ou sur une même salle ne se chevauchent pas)
- Indisponibilités (enseignant ou salle)
- Pause déjeuner (12:00 - 13:30 interdite pour les cours)
- Capacité (cours refusé si effectif du groupe dépasse la capacité de la salle)
- Cours déjà placés (cours figés conservés et bloquant leurs créneaux/ressources)
- Trous (préférence de regroupement des cours réduisant ou évitant les trous)
"""

from __future__ import annotations

from typing import Any

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle

# Configuration minimale : un enseignant, un groupe, une salle
ENSEIGNANT = Enseignant(1, "ENS1", "Dupont", "Jean")
GROUPE = Groupe(1, "Groupe 1", 25, type=TypeGroupe.GROUPE, promotion_id=10)
SALLE = Salle(1, "Salle 101", 30, 15, 30)
MATIERE = Matiere(1, "R1.01", "Initiation")


def creer_cours(
    id_cours: int = 1,
    duree: float = 1.5,
    enseignant: Enseignant | None = ENSEIGNANT,
    groupe: Groupe | None = GROUPE,
    type_cours: TypeCours = TypeCours.TD,
    **placement: Any,
) -> Cours:
    """Crée un cours minimal avec un enseignant et un groupe par défaut."""
    enseignants = [enseignant] if enseignant else []
    groupes = [groupe] if groupe else []
    return Cours(
        id_cours,
        MATIERE,
        groupes,
        type_cours,
        enseignants,
        duree,
        **placement,
    )


def generer(
    cours: list[Cours],
    salles: list[Salle] | None = None,
    indispos_profs: list[IndisponibiliteEnseignant] | None = None,
    indispos_salles: list[IndisponibiliteSalle] | None = None,
    constraints: dict[str, bool] | None = None,
) -> dict[str, Any]:
    """Exécute do_generation avec la configuration minimale par défaut."""
    return do_generation(
        cours,
        salles if salles is not None else [SALLE],
        indispos_profs or [],
        indispos_salles or [],
        constraints=constraints,
    )


# ==============================================================================
# 1. CHEVAUCHEMENTS
# ==============================================================================


def test_pas_de_chevauchement_sur_une_seule_salle() -> None:
    """
    Avec une seule salle disponible, deux cours (même avec des profs ou groupes différents)
    ne doivent jamais occuper le même créneau.
    """
    ens_autre = Enseignant(2, "ENS2", "Martin", "Paul")
    grp_autre = Groupe(2, "Groupe 2", 20, type=TypeGroupe.GROUPE, promotion_id=10)

    # Bloquer toute la semaine sauf lundi 08:00 - 12:00 via indispos de la salle
    indispos_salle = [IndisponibiliteSalle(1, SALLE.numero, Jour.LUNDI, "12:00", "19:30")] + [
        IndisponibiliteSalle(2 + i, SALLE.numero, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    c1 = creer_cours(1, duree=2.0, enseignant=ENSEIGNANT, groupe=GROUPE)
    c2 = creer_cours(2, duree=2.0, enseignant=ens_autre, groupe=grp_autre)

    res = generer([c1, c2], indispos_salles=indispos_salle)

    assert len(res["events"]) == 2
    ev1, ev2 = res["events"]
    assert ev1["dayIndex"] == 0
    assert ev2["dayIndex"] == 0

    # L'un est à 08:00-10:00 et l'autre à 10:00-12:00 (pas de superposition)
    creneaux_occupes = sorted(
        [(ev1["startTime"], ev1["endTime"]), (ev2["startTime"], ev2["endTime"])]
    )
    assert creneaux_occupes == [("08:00", "10:00"), ("10:00", "12:00")]


def test_pas_de_chevauchement_pour_le_meme_enseignant() -> None:
    """
    Un enseignant ayant 2 cours ne peut pas être à deux endroits en même temps,
    même si 2 salles sont disponibles au même moment.
    """
    salle_2 = Salle(2, "Salle 102", 30, 15, 30)
    grp_2 = Groupe(2, "Groupe 2", 20, type=TypeGroupe.GROUPE, promotion_id=10)

    # Restreindre l'enseignant à une fenêtre restreinte : lundi 08:00-12:00
    indispos = [IndisponibiliteEnseignant(1, ENSEIGNANT.code, Jour.LUNDI, "12:00", "19:30")] + [
        IndisponibiliteEnseignant(2 + i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    c1 = creer_cours(1, duree=2.0, enseignant=ENSEIGNANT, groupe=GROUPE)
    c2 = creer_cours(2, duree=2.0, enseignant=ENSEIGNANT, groupe=grp_2)

    res = generer([c1, c2], salles=[SALLE, salle_2], indispos_profs=indispos)

    assert len(res["events"]) == 2
    ev1, ev2 = res["events"]
    assert ev1["dayIndex"] == 0
    assert ev2["dayIndex"] == 0
    # Les deux cours se succèdent sans se chevaucher
    assert ev1["endTime"] <= ev2["startTime"] or ev2["endTime"] <= ev1["startTime"]


def test_pas_de_chevauchement_pour_le_meme_groupe() -> None:
    """
    Un groupe ayant 2 cours avec 2 enseignants différents dans 2 salles
    ne peut pas avoir ses cours placés simultanément.
    """
    salle_2 = Salle(2, "Salle 102", 30, 15, 30)
    ens_2 = Enseignant(2, "ENS2", "Martin", "Paul")

    # On restreint les deux enseignants au lundi 08:00-12:00
    indispos = (
        [IndisponibiliteEnseignant(1, ENSEIGNANT.code, Jour.LUNDI, "12:00", "19:30")]
        + [
            IndisponibiliteEnseignant(2 + i, ENSEIGNANT.code, jour, "08:00", "19:30")
            for i, jour in enumerate(
                [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
            )
        ]
        + [IndisponibiliteEnseignant(10, ens_2.code, Jour.LUNDI, "12:00", "19:30")]
        + [
            IndisponibiliteEnseignant(11 + i, ens_2.code, jour, "08:00", "19:30")
            for i, jour in enumerate(
                [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
            )
        ]
    )

    c1 = creer_cours(1, duree=2.0, enseignant=ENSEIGNANT, groupe=GROUPE)
    c2 = creer_cours(2, duree=2.0, enseignant=ens_2, groupe=GROUPE)

    res = generer([c1, c2], salles=[SALLE, salle_2], indispos_profs=indispos)

    assert len(res["events"]) == 2
    ev1, ev2 = res["events"]
    assert ev1["dayIndex"] == 0
    assert ev2["dayIndex"] == 0
    assert ev1["endTime"] <= ev2["startTime"] or ev2["endTime"] <= ev1["startTime"]


# ==============================================================================
# 2. INDISPONIBILITÉS
# ==============================================================================


def test_indisponibilite_enseignant_respectee() -> None:
    """Un cours ne peut pas être placé sur une plage indisponible de l'enseignant."""
    # L'enseignant n'est disponible QUE le lundi de 10:00 à 12:00
    indispos = [
        IndisponibiliteEnseignant(1, ENSEIGNANT.code, Jour.LUNDI, "08:00", "10:00"),
        IndisponibiliteEnseignant(2, ENSEIGNANT.code, Jour.LUNDI, "12:00", "19:30"),
    ] + [
        IndisponibiliteEnseignant(3 + i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    c = creer_cours(1, duree=2.0)
    res = generer([c], indispos_profs=indispos)

    assert len(res["events"]) == 1
    ev = res["events"][0]
    assert ev["dayIndex"] == 0
    assert ev["startTime"] == "10:00"
    assert ev["endTime"] == "12:00"


def test_indisponibilite_salle_respectee() -> None:
    """Un cours ne peut pas être placé sur une plage indisponible de la salle."""
    # La salle n'est disponible QUE le mardi de 14:00 à 16:00
    indispos_salle = [
        IndisponibiliteSalle(1, SALLE.numero, Jour.MARDI, "08:00", "14:00"),
        IndisponibiliteSalle(2, SALLE.numero, Jour.MARDI, "16:00", "19:30"),
    ] + [
        IndisponibiliteSalle(3 + i, SALLE.numero, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.LUNDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    c = creer_cours(1, duree=2.0)
    res = generer([c], indispos_salles=indispos_salle)

    assert len(res["events"]) == 1
    ev = res["events"][0]
    assert ev["dayIndex"] == 1  # Mardi
    assert ev["startTime"] == "14:00"
    assert ev["endTime"] == "16:00"


# ==============================================================================
# 3. PAUSE DÉJEUNER
# ==============================================================================


def _minutes(horaire: str) -> int:
    heures, minutes = horaire.split(":")
    return int(heures) * 60 + int(minutes)


def _pause_gardee(events: list, debut: str = "12:00", fin: str = "14:00", duree: int = 60) -> bool:
    """Vrai si les cours laissent `duree` minutes libres d'affilée dans la fenêtre [debut, fin]."""
    occupes = sorted(
        (max(_minutes(e["startTime"]), _minutes(debut)), min(_minutes(e["endTime"]), _minutes(fin)))
        for e in events
    )
    libre_depuis = _minutes(debut)
    for d, f in occupes:
        if d >= f:
            continue
        if d - libre_depuis >= duree:
            return True
        libre_depuis = max(libre_depuis, f)
    return _minutes(fin) - libre_depuis >= duree


def test_un_cours_qui_ne_laisse_pas_de_pause_n_est_pas_place() -> None:
    """
    Pause déjeuner par défaut (#232) : 1 h libre d'affilée entre 12:00 et 14:00. Un cours de 3 h
    dans la seule fenêtre libre 11:00-14:00 ne la laisserait pas.
    """
    indispos = [
        IndisponibiliteEnseignant(1, ENSEIGNANT.code, Jour.LUNDI, "08:00", "11:00"),
        IndisponibiliteEnseignant(2, ENSEIGNANT.code, Jour.LUNDI, "14:00", "19:30"),
    ] + [
        IndisponibiliteEnseignant(3 + i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    res = generer([creer_cours(1, duree=3.0)], indispos_profs=indispos)

    assert len(res["events"]) == 0
    assert len(res["errors"]) == 1


def test_cours_places_autour_de_la_pause_dejeuner() -> None:
    """Deux cours de 2 h dans 10:00-15:30 : placés tous les deux, en gardant 1 h entre 12:00 et 14:00."""
    indispos = [
        IndisponibiliteEnseignant(1, ENSEIGNANT.code, Jour.LUNDI, "08:00", "10:00"),
        IndisponibiliteEnseignant(2, ENSEIGNANT.code, Jour.LUNDI, "15:30", "19:30"),
    ] + [
        IndisponibiliteEnseignant(3 + i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    res = generer([creer_cours(1, duree=2.0), creer_cours(2, duree=2.0)], indispos_profs=indispos)

    assert len(res["events"]) == 2
    assert _pause_gardee(res["events"])


# ==============================================================================
# 4. CAPACITÉ DE SALLE
# ==============================================================================


def test_capacite_salle_insuffisante_refuse_placement() -> None:
    """Si la capacité de la salle est strictement inférieure à l'effectif du groupe, le cours n'est pas placé."""
    salle_trop_petite = Salle(1, "Salle Petite", 20, 0, 20)  # Capacité 20
    groupe_grand = Groupe(
        1, "Groupe Grand", 35, type=TypeGroupe.GROUPE, promotion_id=10
    )  # Effectif 35

    c = creer_cours(1, duree=1.5, groupe=groupe_grand)
    res = generer([c], salles=[salle_trop_petite])

    assert len(res["events"]) == 0
    assert len(res["errors"]) == 1
    assert any(err.get("code") == "ROOM_CAPACITY" for err in res["errors"])


def test_capacite_salle_suffisante_accepte_placement() -> None:
    """Si la capacité de la salle est suffisante, le cours est placé."""
    salle_suffisante = Salle(1, "Salle 101", 35, 0, 35)
    groupe = Groupe(1, "Groupe 1", 35, type=TypeGroupe.GROUPE, promotion_id=10)

    c = creer_cours(1, duree=1.5, groupe=groupe)
    res = generer([c], salles=[salle_suffisante])

    assert len(res["events"]) == 1
    assert res["events"][0]["roomIds"] == [salle_suffisante.id]


# ==============================================================================
# 5. COURS DÉJÀ PLACÉS
# ==============================================================================


def test_cours_deja_place_garde_sa_place_et_bloque_son_creneau() -> None:
    """
    Un cours déjà placé (id_jour et heure_debut définis) reste exactement à sa place,
    et le solveur ne peut pas placer un autre cours en conflit sur ce créneau.
    """
    # Cours fixe déjà placé le lundi à 08:00 (durée 2h -> fin 10:00)
    fixe = creer_cours(
        id_cours=1,
        duree=2.0,
        id_jour=0,
        heure_debut="08:00",
        salles_requises=[SALLE],
    )
    # Deuxième cours à placer
    a_placer = creer_cours(id_cours=2, duree=2.0)

    # Restreindre le lundi à 08:00-12:00
    indispos = [IndisponibiliteEnseignant(1, ENSEIGNANT.code, Jour.LUNDI, "12:00", "19:30")] + [
        IndisponibiliteEnseignant(2 + i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    res = generer([fixe, a_placer], indispos_profs=indispos)

    assert len(res["events"]) == 2
    par_cours = {e["slotId"]: e for e in res["events"]}

    # Le cours fixe reste inchangé
    assert par_cours[1]["dayIndex"] == 0
    assert par_cours[1]["startTime"] == "08:00"
    assert par_cours[1]["endTime"] == "10:00"
    assert par_cours[1].get("isFixed") is True

    # Le nouveau cours est placé à la suite à 10:00
    assert par_cours[2]["dayIndex"] == 0
    assert par_cours[2]["startTime"] == "10:00"
    assert par_cours[2]["endTime"] == "12:00"


# ==============================================================================
# 6. TROUS (PRÉFÉRENCE DE REGROUPEMENT)
# ==============================================================================


def test_preference_grouper_cours_evite_les_trous() -> None:
    """
    Avec la préférence USE_PREF_GROUP_COURSES activée et deux cours de 1.5h à placer sur
    une journée avec de larges disponibilités, le solveur regroupe les cours consécutivement
    plutôt que de laisser un trou entre eux.
    """
    # Lundi : matin libre de 08:00 à 12:00 (permet 08:00-09:30 et 10:00-11:30 ou 08:00-11:00)
    # Les autres jours sont bloqués
    indispos = [IndisponibiliteEnseignant(1, ENSEIGNANT.code, Jour.LUNDI, "12:00", "19:30")] + [
        IndisponibiliteEnseignant(2 + i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    c1 = creer_cours(1, duree=1.5)
    c2 = creer_cours(2, duree=1.5)

    res = generer(
        [c1, c2],
        indispos_profs=indispos,
        constraints={
            "USE_PREF_GROUP_COURSES": True,
            "USE_PREF_COURSES_MORNING": False,
            "USE_PREF_17_19H": False,
        },
    )

    assert len(res["events"]) == 2
    events = sorted(res["events"], key=lambda e: e["startTime"])
    ev1, ev2 = events[0], events[1]

    # Pas de trou entre la fin du premier et le début du deuxième
    assert ev1["endTime"] == ev2["startTime"]
