"""
Tests de l'optimisation des salles (salles/optimisation.py) :
1. Contrainte stricte amphis : seuls les cours visant une promotion complète (CM)
   ont le droit d'utiliser un amphi. Un TD ou un TP ne peut jamais aller en amphi.
2. Optimisation par rapport à la taille : placer les plus petits groupes dans les plus
   petites salles possibles selon le nombre de places (ajustement fin).
"""

from __future__ import annotations

from typing import Any, Dict, List

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.matiere import Matiere
from models.salle import Salle
from salles.optimisation import est_promotion_complete, est_un_amphi

SALLE_PETITE = Salle(1, "104", 16, 0, 16)
SALLE_MOYENNE = Salle(2, "205", 36, 0, 36)
SALLE_GRANDE = Salle(3, "R46", 60, 0, 60)
AMPHI_A = Salle(16, "AmpA", 163, 0, 163)
AMPHI_C = Salle(18, "AC", 120, 0, 120)


def cours_td(effectif: int = 25, id_cours: int = 1) -> Cours:
    groupe = Groupe(id_cours, f"BUT1 G{id_cours}", effectif, type=TypeGroupe.GROUPE)
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Dev"),
        [groupe],
        TypeCours.TD,
        [Enseignant(id_cours, "ABC", "Nom", "Prénom")],
        1.5,
    )


def cours_tp(effectif: int = 14, id_cours: int = 2) -> Cours:
    groupe = Groupe(id_cours, f"BUT1 G1A", effectif, type=TypeGroupe.SOUS_GROUPE)
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Système"),
        [groupe],
        TypeCours.TP,
        [Enseignant(id_cours, "XYZ", "Nom", "Prénom")],
        1.5,
    )


def cours_promo_cm(effectif: int = 110, id_cours: int = 3) -> Cours:
    promo = Groupe(id_cours, "BUT1", effectif, type=TypeGroupe.PROMOTION)
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Maths"),
        [promo],
        TypeCours.CM,
        [Enseignant(id_cours, "PRF", "Nom", "Prénom")],
        1.5,
    )


def generer(cours: List[Cours], salles: List[Salle]) -> Dict[str, Any]:
    return do_generation(cours, salles, [], [], constraints={})


def test_detection_amphi() -> None:
    assert est_un_amphi(AMPHI_A) is True
    assert est_un_amphi(AMPHI_C) is True
    assert est_un_amphi(Salle(99, "Amphi Gaston Berger", 150, 0, 150)) is True
    assert est_un_amphi(SALLE_PETITE) is False
    assert est_un_amphi(SALLE_MOYENNE) is False
    assert est_un_amphi(SALLE_GRANDE) is False


def test_detection_promotion_complete() -> None:
    assert est_promotion_complete(cours_promo_cm()) is True
    assert est_promotion_complete(cours_td()) is False
    assert est_promotion_complete(cours_tp()) is False


def test_un_groupe_de_td_ne_peut_jamais_etre_place_en_amphi() -> None:
    # Si seules des salles amphis sont disponibles, le TD n'est pas placé
    resultat = generer([cours_td(effectif=25)], [AMPHI_A, AMPHI_C])

    assert resultat["events"] == []
    assert len(resultat["errors"]) == 1
    assert resultat["errors"][0]["code"] == "CONSTRAINT_AMPHI_RESERVED"


def test_une_promotion_complete_peut_aller_en_amphi() -> None:
    resultat = generer([cours_promo_cm(effectif=110)], [AMPHI_C, AMPHI_A])

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    # AC a 120 places, AmpA a 163 places : AC est la plus petite salle adaptée pour 110
    assert resultat["events"][0]["roomIds"] == [AMPHI_C.id]


def test_un_petit_groupe_est_place_dans_la_plus_petite_salle_possible() -> None:
    # Un sous-groupe de 14 étudiants a le choix entre :
    # - 104 (16 places, surplus = 2)
    # - 205 (36 places, surplus = 22)
    # - R46 (60 places, surplus = 46)
    # Le solveur doit obligatoirement choisir 104 pour préserver les grandes salles.
    resultat = generer([cours_tp(effectif=14)], [SALLE_GRANDE, SALLE_MOYENNE, SALLE_PETITE])

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["roomIds"] == [SALLE_PETITE.id]


def test_deux_groupes_differents_recoivent_chacun_la_salle_la_mieux_ajustee() -> None:
    # Un groupe de 14 et un groupe de 25, avec une salle de 16 et une salle de 36 disponibles
    c_tp = cours_tp(effectif=14, id_cours=1)
    c_td = cours_td(effectif=25, id_cours=2)
    resultat = generer([c_tp, c_td], [SALLE_MOYENNE, SALLE_PETITE])

    assert resultat["errors"] == []
    par_cours = {e["slotId"]: e for e in resultat["events"]}
    assert par_cours[1]["roomIds"] == [SALLE_PETITE.id]  # TP (14) -> salle de 16
    assert par_cours[2]["roomIds"] == [SALLE_MOYENNE.id]  # TD (25) -> salle de 36


def test_un_groupe_de_tp_ne_peut_jamais_etre_place_en_amphi() -> None:
    # Un TP ne peut en aucun cas être placé en amphi
    resultat = generer([cours_tp(effectif=14)], [AMPHI_A, AMPHI_C])

    assert resultat["events"] == []
    assert len(resultat["errors"]) == 1
    assert resultat["errors"][0]["code"] == "CONSTRAINT_AMPHI_RESERVED"


def test_une_salle_non_amphi_est_prioritaire_sur_un_amphi_si_suffisante() -> None:
    # Promotion de 50 personnes.
    # Une grande salle classique non-amphi B200 (60 places) et un amphi AmpC (60 places) sont disponibles.
    # Le solveur doit faire passer en premier la salle non-amphi.
    salle_normale_60 = Salle(30, "B200", 60, 0, 60)
    amphi_60 = Salle(31, "AmphiC", 60, 0, 60)

    resultat = generer([cours_promo_cm(effectif=50)], [amphi_60, salle_normale_60])

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["roomIds"] == [salle_normale_60.id]
