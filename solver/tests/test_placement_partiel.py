"""
Un cours impossible à placer n'empêche plus de placer les autres (#220) : chaque cours est placé
au plus une fois, et ne pas le placer coûte cher dans l'objectif au lieu de rendre le problème
infaisable.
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

SALLE = Salle(1, "B201", 40, 20, 40)
ENSEIGNANT = Enseignant(1, "ABC", "Nom", "Prénom")


def cours_de_2h(id_cours: int) -> Cours:
    groupe = Groupe(id_cours, f"BUT1 G{id_cours}", 20, type=TypeGroupe.GROUPE)
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Dev"),
        [groupe],
        TypeCours.TD,
        [ENSEIGNANT],
        2.0,
    )


def test_un_cours_impossible_n_empeche_pas_de_placer_l_autre() -> None:
    # ABC n'est libre que le lundi de 08:00 à 10:00 : un seul de ses deux cours de 2 h peut y tenir.
    # Avant #220, le modèle était infaisable et aucun des deux n'était placé.
    indispos = [IndisponibiliteEnseignant(1, "ABC", Jour.LUNDI, "10:00", "19:30")] + [
        IndisponibiliteEnseignant(2 + i, "ABC", jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    resultat = do_generation([cours_de_2h(1), cours_de_2h(2)], [SALLE], indispos, [], None)

    [evenement] = resultat["events"]
    assert (evenement["dayIndex"], evenement["startTime"], evenement["endTime"]) == (
        0,
        "08:00",
        "10:00",
    )
    [erreur] = resultat["errors"]
    assert erreur["code"] == "TEACHER_CONFLICT"
    assert "ABC" in erreur["reason"]
    assert erreur["slotId"] != evenement["slotId"]
