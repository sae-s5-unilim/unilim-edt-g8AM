"""
Jumelage de salles (salles/jumelage.py) : un cours qui demande N salles les obtient toutes sur
le même créneau, ou n'est pas placé avec un motif clair (ROOM_PAIRING). Le jumelage sert à loger
un public trop nombreux pour une salle : ce sont les N salles réunies qui doivent suffire.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from generation import do_generation, jours
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe
from models.indispo import IndisponibiliteSalle
from models.matiere import Matiere
from models.salle import Salle
from repository import _rooms_count
from salles.jumelage import CODE_JUMELAGE, nb_salles_demandees

A101 = Salle(1, "A101", 30, 0, 30)
A102 = Salle(2, "A102", 30, 0, 30)
A103 = Salle(3, "A103", 30, 0, 30)


def cours_jumele(
    nb_salles: int,
    effectif: int = 50,
    salles_requises: Optional[List[Salle]] = None,
    id_cours: int = 1,
    groupe: str = "BUT1 G1",
    enseignant: str = "ABC",
) -> Cours:
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Réseaux"),
        [Groupe(id_cours, groupe, effectif)],
        TypeCours.TD,
        [Enseignant(id_cours, enseignant, "Nom", "Prénom")],
        1.5,
        salles_requises,
        False,
        nb_salles,
    )


def generer(
    cours: List[Cours],
    salles: List[Salle],
    indispos_salles: Optional[List[IndisponibiliteSalle]] = None,
) -> Dict[str, Any]:
    return do_generation(cours, salles, [], indispos_salles or [], constraints={})


def test_un_cours_jumele_obtient_ses_deux_salles_sur_le_meme_creneau() -> None:
    resultat = generer([cours_jumele(2, effectif=50)], [A101, A102])

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1, "un seul cours, donc un seul événement"
    assert sorted(resultat["events"][0]["roomIds"]) == [A101.id, A102.id]


def test_les_salles_sont_choisies_parmi_les_salles_requises() -> None:
    resultat = generer([cours_jumele(2, salles_requises=[A101, A103])], [A101, A102, A103])

    assert sorted(resultat["events"][0]["roomIds"]) == [A101.id, A103.id]


def test_pas_assez_de_salles_donne_un_motif_clair() -> None:
    resultat = generer([cours_jumele(2, effectif=20)], [A101])

    assert resultat["events"] == []
    assert [e["code"] for e in resultat["errors"]] == [CODE_JUMELAGE]
    assert "2 salles demandées" in resultat["errors"][0]["reason"]


def test_des_salles_trop_petites_meme_reunies_donnent_un_motif_clair() -> None:
    petites = [Salle(1, "B1", 20, 0, 20), Salle(2, "B2", 20, 0, 20)]
    resultat = generer([cours_jumele(2, effectif=50)], petites)

    assert resultat["events"] == []
    assert [e["code"] for e in resultat["errors"]] == [CODE_JUMELAGE]
    assert "40 places" in resultat["errors"][0]["reason"]


def test_deux_salles_jamais_libres_ensemble_donnent_un_motif_clair() -> None:
    # A102 est indisponible toute la semaine : il n'existe aucun créneau où les deux sont libres.
    indispos = [IndisponibiliteSalle(0, "A102", jour, "08:00", "19:30") for jour in jours]
    resultat = generer([cours_jumele(2)], [A101, A102], indispos)

    assert resultat["events"] == []
    assert [e["code"] for e in resultat["errors"]] == [CODE_JUMELAGE]
    assert "libres en même temps" in resultat["errors"][0]["reason"]


def test_un_cours_jumele_bloque_ses_salles_pour_les_autres_cours() -> None:
    jumele = cours_jumele(2, effectif=50, id_cours=1, groupe="BUT1 G1", enseignant="ABC")
    autre = cours_jumele(1, effectif=20, id_cours=2, groupe="BUT1 G2", enseignant="XYZ")
    resultat = generer([jumele, autre], [A101, A102])

    assert resultat["errors"] == []
    par_cours = {e["slotId"]: e for e in resultat["events"]}
    a, b = par_cours[1], par_cours[2]
    if a["dayIndex"] == b["dayIndex"]:
        # Les deux salles sont prises par le cours jumelé : l'autre cours ne peut pas le chevaucher.
        assert a["endTime"] <= b["startTime"] or b["endTime"] <= a["startTime"]


def test_un_cours_a_une_salle_ne_change_pas() -> None:
    resultat = generer([cours_jumele(1, effectif=20)], [A101, A102])

    assert resultat["errors"] == []
    assert len(resultat["events"][0]["roomIds"]) == 1


def test_un_nombre_de_salles_absent_ou_nul_vaut_une_salle() -> None:
    assert nb_salles_demandees(cours_jumele(0)) == 1
    assert nb_salles_demandees(cours_jumele(-3)) == 1


def test_le_nombre_de_salles_est_lu_selon_le_type_du_creneau() -> None:
    row: Dict[str, Any] = {
        "course_type": "TD",
        "cm_rooms_count": 1,
        "td_rooms_count": 2,
        "tp_rooms_count": 1,
        "sae_rooms_count": 1,
    }
    assert _rooms_count(row) == 2
    assert _rooms_count({**row, "course_type": "CM"}) == 1
    assert _rooms_count({"course_type": "TP"}) == 1


GRANDE_SALLE = Salle(4, "B200", 60, 0, 60)


def test_un_cours_jumele_priorise_une_seule_salle_assez_grande_si_disponible() -> None:
    # Effectif 50, cours demandant 2 salles si nécessaire.
    # Une grande salle (60 places) et les deux salles A101 (30) et A102 (30) sont disponibles.
    # Le solveur doit choisir la grande salle seule (1 salle) au lieu de jumeler à tout va.
    resultat = generer([cours_jumele(2, effectif=50)], [A101, A102, GRANDE_SALLE])

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["roomIds"] == [GRANDE_SALLE.id]


def test_un_cours_jumele_utilise_le_jumelage_si_la_grande_salle_est_indisponible() -> None:
    # La grande salle est indisponible toute la semaine : le solveur bascule sur le jumelage des deux salles A101 et A102.
    indispo_grande_salle = [IndisponibiliteSalle(0, "B200", jour, "08:00", "19:30") for jour in jours]
    resultat = generer([cours_jumele(2, effectif=50)], [A101, A102, GRANDE_SALLE], indispo_grande_salle)

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    assert sorted(resultat["events"][0]["roomIds"]) == [A101.id, A102.id]
