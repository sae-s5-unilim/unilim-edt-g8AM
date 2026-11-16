"""
Tests de la capacité examen des salles pour une évaluation (#272, rectification) :

1. Une évaluation peut en théorie se tenir dans n'importe quelle salle : rien n'est refusé.
2. Elle est malgré tout préférée dans une salle dont la capacité examen suffit pour l'effectif,
   quand une telle salle est libre.
3. Un cours ordinaire (pas une évaluation) n'est pas concerné : il continue de se régler sur la
   capacité normale des salles, comme avant #272.
4. Quand la meilleure salle seule manque de 3 places ou plus en condition examen, l'évaluation est
   répartie sur deux salles dont les capacités examen réunies suffisent (405 points). À 2 places
   manquantes (400 points), elle reste dans une seule salle.
"""

from __future__ import annotations

from typing import Dict, List

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.matiere import Matiere
from models.salle import Salle
from salles.optimisation import manque_capacite_examen, surplus_capacite_salle

ENSEIGNANT = Enseignant(1, "PRF", "Nom", "Prénom")

# Une même capacité normale (40 places), mais une capacité examen différente : espacée (104, 20
# places en examen) ou non (204, 38 places en examen, presque comme en cours normal).
SALLE_PEU_ESPACEE = Salle(1, "204", 40, 0, 38)
SALLE_ESPACEE = Salle(2, "104", 40, 0, 20)


def evaluation(effectif: int = 25) -> Cours:
    groupe = Groupe(1, "BUT1 G1", effectif, type=TypeGroupe.GROUPE)
    return Cours(
        1,
        Matiere(1, "R101", "Dev"),
        [groupe],
        TypeCours.TD,
        [ENSEIGNANT],
        1.5,
        est_evaluation=True,
    )


def generer(salles: List[Salle]) -> Dict[str, object]:
    return do_generation([evaluation()], salles, [], [], constraints={})


def test_surplus_capacite_salle_utilise_la_capacite_examen_pour_une_evaluation() -> None:
    # 38 places en examen, pour un effectif de 25 : surplus de 13
    assert surplus_capacite_salle(evaluation(), SALLE_PEU_ESPACEE, pour_examen=True) == 13
    # Sans condition examen, c'est la capacité normale (40) qui compte : surplus de 15
    assert surplus_capacite_salle(evaluation(), SALLE_PEU_ESPACEE, pour_examen=False) == 15


def test_manque_capacite_examen() -> None:
    # 20 places en examen, pour un effectif de 25 : 5 places manquent
    assert manque_capacite_examen(evaluation(), SALLE_ESPACEE) == 5
    # 38 places en examen, pour un effectif de 25 : aucune ne manque
    assert manque_capacite_examen(evaluation(), SALLE_PEU_ESPACEE) == 0


def test_une_evaluation_preferere_la_salle_a_la_capacite_examen_suffisante() -> None:
    # Les deux salles conviennent en cours normal (40 places chacune) : seule la capacité examen
    # les départage, la salle espacée (20 places en examen) manque de 5 places pour l'effectif (25).
    resultat = generer([SALLE_ESPACEE, SALLE_PEU_ESPACEE])

    assert resultat["errors"] == []
    [evenement] = resultat["events"]
    assert evenement["roomIds"] == [SALLE_PEU_ESPACEE.id]


def test_une_evaluation_est_quand_meme_placee_si_seule_une_salle_peu_espacee_est_libre() -> None:
    # Rectification #272 : rien n'est refusé, la préférence ne bloque jamais le placement.
    resultat = generer([SALLE_ESPACEE])

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 1


def test_un_cours_ordinaire_n_est_pas_concerne_par_la_capacite_examen() -> None:
    groupe = Groupe(1, "BUT1 G1", 25, type=TypeGroupe.GROUPE)
    cours_ordinaire = Cours(
        1, Matiere(1, "R101", "Dev"), [groupe], TypeCours.TD, [ENSEIGNANT], 1.5
    )

    # Les deux salles ont la même capacité normale (40) : aucune préférence ne les départage,
    # le solveur peut choisir l'une ou l'autre (contrairement à une évaluation).
    assert surplus_capacite_salle(cours_ordinaire, SALLE_ESPACEE) == surplus_capacite_salle(
        cours_ordinaire, SALLE_PEU_ESPACEE
    )


# Une grande salle « espacée » en examen (60 places, 40 en examen) et deux salles de 30 places.
GRANDE_SALLE_ESPACEE = Salle(3, "R46", 60, 0, 40)
SALLE_30_A = Salle(4, "208", 30, 0, 30)
SALLE_30_B = Salle(5, "209", 30, 0, 30)
SALLES_REPARTITION = [GRANDE_SALLE_ESPACEE, SALLE_30_A, SALLE_30_B]


def _salles_du_cours(cours: Cours) -> List[int]:
    resultat = do_generation([cours], SALLES_REPARTITION, [], [], constraints={})
    assert resultat["errors"] == []
    [evenement] = resultat["events"]
    return sorted(evenement["roomIds"])


def test_une_evaluation_trop_nombreuse_est_repartie_sur_deux_salles() -> None:
    # 55 étudiants : 15 places manquent en examen dans R46 (15 × 200 = 3 000), les deux salles de
    # 30 en logent 60 en examen (405). L'évaluation est répartie sur les deux salles de 30.
    assert _salles_du_cours(evaluation(55)) == [SALLE_30_A.id, SALLE_30_B.id]


def test_une_evaluation_reste_dans_une_salle_quand_il_ne_manque_que_deux_places() -> None:
    # 42 étudiants : 2 places manquent en examen dans R46 (2 × 200 = 400), moins que la répartition
    # (405) : l'évaluation reste dans R46.
    assert _salles_du_cours(evaluation(42)) == [GRANDE_SALLE_ESPACEE.id]


def test_un_cours_ordinaire_n_est_jamais_reparti() -> None:
    # Même effectif que l'évaluation répartie, mais un cours ordinaire : R46 (60 places) suffit.
    groupe = Groupe(1, "BUT1 G1", 55, type=TypeGroupe.GROUPE)
    cours_ordinaire = Cours(1, Matiere(1, "R101", "Dev"), [groupe], TypeCours.TD, [ENSEIGNANT], 1.5)

    assert _salles_du_cours(cours_ordinaire) == [GRANDE_SALLE_ESPACEE.id]
