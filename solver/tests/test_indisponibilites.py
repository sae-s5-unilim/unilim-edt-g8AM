"""
Les plages d'indisponibilité deviennent des créneaux de 30 minutes bloqués pour le solveur.

Une plage « de 14:00 à 16:00 » bloque [14:00, 16:00[ : le cours qui suit peut commencer à 16:00.
Ces tests n'ont pas besoin de base de données.
"""

from __future__ import annotations

from typing import Any, Dict, List

from generation import CRANEAUX_COUNT, _build_unavailability_map, do_generation, jours
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe
from models.indispo import IndisponibiliteEnseignant, PreferenceEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from models.matiere import Matiere
from models.salle import Salle
from repository import _to_unavailable_ranges

JOUR_TO_INDEX = {jour: index for index, jour in enumerate(jours)}
SEMAINE = [Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]

# Le samedi est écarté pour ne pas dépendre de l'option SAMEDI dans les tests de placement.
CONTRAINTES = {
    "USE_CONSTRAINT_SATURDAY": True,
    "USE_CONSTRAINT_INDISPO_TEACHERS": True,
    "USE_PREF_COURSES_MORNING": True,
}


def indispo(jour: Jour, debut: str, fin: str) -> IndisponibiliteEnseignant:
    return IndisponibiliteEnseignant(0, "ABC", jour, debut, fin)


def carte(plages: List[IndisponibiliteEnseignant]):
    return _build_unavailability_map(plages, lambda p: p.enseignant_code, "enseignant", JOUR_TO_INDEX)


def creneaux_bloques(plages: List[IndisponibiliteEnseignant]) -> List[int]:
    slots = carte(plages)[("ABC", JOUR_TO_INDEX[plages[0].jour])]
    return [index for index, bloque in enumerate(slots) if bloque]


def generer(duree: float, plages: List[IndisponibiliteEnseignant]):
    groupe = Groupe(1, "BUT1 G1", 20)
    enseignant = Enseignant(1, "ABC", "Nom", "Prénom")
    cours = Cours(1, Matiere(1, "R101", "Réseaux"), [groupe], TypeCours.TD, [enseignant], duree)
    return do_generation(
        [cours],
        [Salle(1, "A101", 30, 0, 30)],
        plages,
        [],
        constraints=CONTRAINTES,
    )


# --- la borne de fin est exclue (#214) ---------------------------------------------------


def test_une_plage_bloque_jusqu_a_sa_fin_exclue():
    # 14:00 = créneau 12, 16:00 = créneau 16
    assert creneaux_bloques([indispo(Jour.LUNDI, "14:00", "16:00")]) == [12, 13, 14, 15]


def test_un_cours_peut_commencer_a_la_fin_d_une_indisponibilite():
    # Lundi 8:00-10:00 indisponible, les autres jours bloqués jusqu'à 19:00.
    # Un cours de 2 h ne tient pas dans le dernier créneau (19:00-19:30) des autres jours :
    # il ne reste que le lundi, et son premier départ possible est 10:00.
    plages = [indispo(Jour.LUNDI, "08:00", "10:00")] + [
        indispo(jour, "08:00", "19:00") for jour in SEMAINE[1:]
    ]
    resultat = generer(2.0, plages)

    assert [e["startTime"] for e in resultat["events"]] == ["10:00"]
    assert resultat["events"][0]["dayIndex"] == 0


# --- toute fin valide est comprise (#215) ------------------------------------------------


def test_une_plage_peut_finir_a_19h30():
    # 18:00 = créneau 20 ; la grille s'arrête au créneau 22 (19:00-19:30)
    assert creneaux_bloques([indispo(Jour.LUNDI, "18:00", "19:30")]) == [20, 21, 22]
    assert CRANEAUX_COUNT == 23


def test_une_semaine_entierement_indisponible_ne_place_rien():
    plages = [indispo(jour, "08:00", "19:30") for jour in SEMAINE]
    resultat = generer(1.0, plages)

    assert resultat["events"] == []
    assert [e["code"] for e in resultat["errors"]] == ["NOT_SCHEDULED"]


def test_une_heure_hors_grille_est_arrondie_du_cote_prudent():
    # 08:15 -> 09:10 : on bloque de 08:00 à 09:30 plutôt que de laisser un trou.
    assert creneaux_bloques([indispo(Jour.LUNDI, "08:15", "09:10")]) == [0, 1, 2]


# --- plage « disponible » transformée en indisponibilités (repository) ------------------


def regle(kind: str, debut: str, fin: str) -> Dict[str, Any]:
    return {"key": "ABC", "weekday": "monday", "kind": kind, "start_time": debut, "end_time": fin}


def test_disponible_jusqu_a_19h30_ne_laisse_rien_apres():
    resultat = _to_unavailable_ranges([regle("available", "17:30", "19:30")])
    assert resultat[("ABC", "monday")] == [("08:00", "17:30", "STRICT")]


def test_disponible_jusqu_a_19h_bloque_le_dernier_creneau():
    resultat = _to_unavailable_ranges([regle("available", "08:00", "19:00")])
    assert resultat[("ABC", "monday")] == [("19:00", "19:30", "STRICT")]


def test_exceptionnel_prioritaire_sur_recurrent_deplacement_creneau_disponible():
    # Cas d'usage : prof dispo toute la semaine de 17h30 à 19h30 (récurrent),
    # mais exceptionnellement indispo de 17h30 à 19h30 et dispo de 15h30 à 17h30 ce jour-là.
    lignes: List[Dict[str, Any]] = [
        {**regle("available", "17:30", "19:30"), "recurrent": True, "week_id": 1},
        {**regle("available", "15:30", "17:30"), "recurrent": False, "week_id": 1},
        {**regle("unavailable", "17:30", "19:30"), "recurrent": False, "week_id": 1},
    ]
    resultat = _to_unavailable_ranges(lignes)
    assert resultat[("ABC", "monday")] == [
        ("08:00", "15:30", "STRICT"),
        ("17:30", "19:30", "STRICT"),
    ]


def test_disponibilite_exceptionnelle_debloque_indisponibilite_recurrente():
    lignes: List[Dict[str, Any]] = [
        {**regle("unavailable", "08:00", "18:00"), "recurrent": True, "week_id": 1},
        {**regle("available", "10:00", "12:00"), "recurrent": False, "week_id": 1},
    ]
    resultat = _to_unavailable_ranges(lignes)
    assert resultat[("ABC", "monday")] == [
        ("08:00", "10:00", "STRICT"),
        ("12:00", "18:00", "STRICT"),
    ]


# --- nature flexible / souhaitée (#257) ---------------------------------------------------


def indispo_flexible(jour: Jour, debut: str, fin: str) -> IndisponibiliteEnseignant:
    return IndisponibiliteEnseignant(0, "ABC", jour, debut, fin, nature="FLEXIBLE")


def test_indisponibilite_flexible_est_evitee_quand_une_alternative_existe():
    # Lundi 08:00-10:00 disponible, 10:00-12:00 souhaitée/flexible, autres jours bloqués
    plages = [indispo_flexible(Jour.LUNDI, "10:00", "12:00")] + [
        indispo(jour, "08:00", "19:00") for jour in SEMAINE[1:]
    ]
    # Le cours de 2h a le choix entre 08:00-10:00 (libre) et 10:00-12:00 (flexible).
    # Le solveur doit préférer le créneau libre (08:00).
    resultat = generer(2.0, plages)

    assert [e["startTime"] for e in resultat["events"]] == ["08:00"]
    assert resultat["events"][0]["dayIndex"] == 0


def test_indisponibilite_flexible_accepte_le_placement_si_aucun_autre_choix():
    # Tout est bloqué strictement sauf lundi 08:00-10:00 qui est souhaitée (flexible)
    plages = [indispo_flexible(Jour.LUNDI, "08:00", "10:00")] + [
        indispo(Jour.LUNDI, "10:00", "19:30")
    ] + [
        indispo(jour, "08:00", "19:30") for jour in SEMAINE[1:]
    ]
    # Si la plage était stricte, generer échouerait avec NOT_SCHEDULED.
    # Comme elle est flexible, le cours est quand même placé dessus !
    resultat = generer(2.0, plages)

    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["startTime"] == "08:00"
    assert resultat["events"][0]["dayIndex"] == 0


# --- créneaux souhaités / préférés (kind PREFERRED) -----------------------------------------


def test_to_unavailable_ranges_ignore_les_creneaux_preferes():
    rows = [
        {"key": "ABC", "weekday": "tuesday", "kind": "preferred", "nature": "FLEXIBLE", "start_time": "14:00", "end_time": "16:00", "recurrent": True},
    ]
    assert _to_unavailable_ranges(rows) == {}


def test_creneau_prefere_est_favorise_par_le_solveur():
    # L'enseignant est libre lundi et mardi, mais préfère mardi 14:00-16:00.
    # Même avec la préférence matin par défaut, le créneau préféré (14:00-16:00 mardi) doit l'emporter.
    preferences = [PreferenceEnseignant(1, "ABC", Jour.MARDI, "14:00", "16:00")]
    cours_item = Cours(
        1,
        Matiere(1, "R101", "Dev"),
        [Groupe(1, "G1", 20)],
        TypeCours.TD,
        [Enseignant(1, "ABC", "Nom", "Prénom")],
        2.0,
    )
    salle = Salle(1, "B201", 30, 15, 30)

    resultat = do_generation(
        [cours_item],
        [salle],
        [],
        [],
        constraints={"USE_PREF_COURSES_MORNING": True},
        preferences_enseignants=preferences,
    )

    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["dayIndex"] == 1
    assert resultat["events"][0]["startTime"] == "14:00"


def test_creneau_prefere_reste_flexible_si_indisponible():
    # L'enseignant préfère mardi 14:00-16:00 mais est strictement indisponible mardi toute la journée.
    # Le cours doit tout de même être placé un autre jour sans bloquer la génération.
    preferences = [PreferenceEnseignant(1, "ABC", Jour.MARDI, "14:00", "16:00")]
    plages = [indispo(Jour.MARDI, "08:00", "19:30")]
    cours_item = Cours(
        1,
        Matiere(1, "R101", "Dev"),
        [Groupe(1, "G1", 20)],
        TypeCours.TD,
        [Enseignant(1, "ABC", "Nom", "Prénom")],
        2.0,
    )
    salle = Salle(1, "B201", 30, 15, 30)

    resultat = do_generation(
        [cours_item],
        [salle],
        plages,
        [],
        constraints=None,
        preferences_enseignants=preferences,
    )

    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["dayIndex"] != 1
