"""
Un cours laissé de côté parce que son enseignant dépasse son plafond d'heures hebdomadaire le dit :
avant, le motif était un « conflit global » qui ne désignait pas la vraie cause (#347).
"""

from __future__ import annotations

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.matiere import Matiere
from models.salle import Salle
from orchestration.diagnostics import charges_enseignants, diagnostiquer_cours
from orchestration.indisponibilites import Indisponibilites
from orchestration.options import Options
from tests.categories import ENSEIGNANT, ENSEIGNANT_CHERCHEUR

SALLE = Salle(1, "B201", 40, 20, 40)


def cours_de_2h(id_cours: int, enseignant: Enseignant) -> Cours:
    groupe = Groupe(id_cours, f"BUT1 G{id_cours}", 20, type=TypeGroupe.GROUPE)
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Dev"),
        [groupe],
        TypeCours.TD,
        [enseignant],
        2.0,
    )


def huit_cours(enseignant: Enseignant) -> list[Cours]:
    return [cours_de_2h(i, enseignant) for i in range(1, 9)]


def test_les_heures_demandees_sont_comptees_par_enseignant() -> None:
    chercheur = Enseignant(1, "ABC", "Nom", "Prénom", **ENSEIGNANT_CHERCHEUR)
    autre = Enseignant(2, "XYZ", "Autre", "Prénom", **ENSEIGNANT)
    cours = [*huit_cours(chercheur), cours_de_2h(9, autre)]

    assert charges_enseignants(cours) == {1: 16.0, 2: 2.0}


def test_un_enseignant_au_dessus_de_son_plafond_est_nomme_dans_le_motif() -> None:
    # 16 h demandées pour un chercheur plafonné à 15 h : au mieux 7 cours de 2 h, le huitième reste
    chercheur = Enseignant(1, "ABC", "Nom", "Prénom", **ENSEIGNANT_CHERCHEUR)

    resultat = do_generation(huit_cours(chercheur), [SALLE], [], [], None)

    assert len(resultat["events"]) == 7
    [erreur] = resultat["errors"]
    assert erreur["code"] == "TEACHER_HOURS_LIMIT"
    assert "ABC" in erreur["reason"]
    assert "16 h" in erreur["reason"]
    assert "15 h" in erreur["reason"]
    assert "chercheur" in erreur["reason"]


def test_sans_la_limite_horaire_tous_les_cours_sont_places() -> None:
    chercheur = Enseignant(1, "ABC", "Nom", "Prénom", **ENSEIGNANT_CHERCHEUR)

    resultat = do_generation(
        huit_cours(chercheur), [SALLE], [], [], {"USE_CONSTRAINT_TEACHER_HOURS_LIMIT": False}
    )

    assert len(resultat["events"]) == 8
    assert resultat["errors"] == []


def _diagnostic(cours: Cours, charges: dict, constraints: dict | None = None) -> tuple:
    options = Options.depuis_demande(constraints)
    return diagnostiquer_cours(cours, [SALLE], Indisponibilites([], [], options), options, charges)


def test_un_enseignant_sous_son_plafond_reste_un_conflit_global() -> None:
    personnel = Enseignant(1, "ABC", "Nom", "Prénom", **ENSEIGNANT)  # plafond de 35 h

    code, _ = _diagnostic(cours_de_2h(1, personnel), {1: 16.0})

    assert code == "GLOBAL_CONFLICT"


def test_le_motif_du_plafond_ne_remplace_pas_une_cause_plus_precise() -> None:
    # Aucune salle assez grande : c'est la capacité qu'on annonce, pas le plafond de l'enseignant
    chercheur = Enseignant(1, "ABC", "Nom", "Prénom", **ENSEIGNANT_CHERCHEUR)
    cours = Cours(
        1,
        Matiere(1, "R101", "Dev"),
        [Groupe(1, "BUT1 G1", 90, type=TypeGroupe.GROUPE)],
        TypeCours.TD,
        [chercheur],
        2.0,
    )

    code, _ = _diagnostic(cours, {1: 16.0})

    assert code == "ROOM_CAPACITY"


def test_le_plafond_n_est_pas_cite_quand_la_contrainte_est_desactivee() -> None:
    chercheur = Enseignant(1, "ABC", "Nom", "Prénom", **ENSEIGNANT_CHERCHEUR)

    code, _ = _diagnostic(
        cours_de_2h(1, chercheur), {1: 16.0}, {"USE_CONSTRAINT_TEACHER_HOURS_LIMIT": False}
    )

    assert code == "GLOBAL_CONFLICT"
