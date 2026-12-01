"""Tests pour le retour enrichi de do_generation (statut CP-SAT, durée, objectif, scores de préférences)."""

from ortools.sat.python import cp_model

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.matiere import Matiere
from models.salle import Salle

SALLE = Salle(1, "101", 30, 0, 0)
MATIERE = Matiere(1, "R1.01", "Info")
ENSEIGNANT = Enseignant(1, "ENS1", "Dupont", "Jean")
GROUPE = Groupe(1, "Groupe 1", 20, type=TypeGroupe.GROUPE, promotion_id=10)


def creer_cours(id_cours: int, duree: float = 2.0) -> Cours:
    return Cours(
        id_cours,
        MATIERE,
        [GROUPE],
        TypeCours.TD,
        [ENSEIGNANT],
        duree,
    )


def test_do_generation_renvoie_statut_duree_objectif_et_scores() -> None:
    c1 = creer_cours(1, duree=1.5)
    c2 = creer_cours(2, duree=1.5)

    res = do_generation(
        cours=[c1, c2],
        salles=[SALLE],
        indisponibilites_enseignants=[],
        indisponibilites_salles=[],
        constraints={"USE_PREF_17_19H": True, "USE_PREF_EVITER_TROUS": True},
    )

    assert "status" in res
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert "statusLabel" in res
    assert res["statusLabel"] in ("optimal", "meilleur trouvé dans le temps imparti")
    assert "duration" in res
    assert isinstance(res["duration"], float)
    assert res["duration"] >= 0.0
    assert "objectiveValue" in res
    assert res["objectiveValue"] is not None
    assert "preferenceScores" in res
    assert isinstance(res["preferenceScores"], dict)
    assert "USE_PREF_17_19H" in res["preferenceScores"]
    assert "USE_PREF_EVITER_TROUS" in res["preferenceScores"]


def test_timeout_sans_solution_ne_renvoie_pas_de_conflit_global(monkeypatch) -> None:
    from orchestration import modele

    # Simuler un solveur qui renvoie UNKNOWN (timeout sans solution)
    orig_resoudre = modele.ModeleEdt.resoudre

    def mock_resoudre(self, arret_demande=None):
        solver, _ = orig_resoudre(self, arret_demande)
        return solver, cp_model.UNKNOWN

    monkeypatch.setattr(modele.ModeleEdt, "resoudre", mock_resoudre)

    c1 = creer_cours(1, duree=1.5)
    res = do_generation(
        cours=[c1],
        salles=[SALLE],
        indisponibilites_enseignants=[],
        indisponibilites_salles=[],
    )

    assert res["status"] == "TIMEOUT"
    assert res["statusLabel"] == "aucune solution"
    assert len(res["errors"]) == 1
    err = res["errors"][0]
    assert err["code"] == "TIMEOUT"
    assert "temps imparti" in err["reason"]
