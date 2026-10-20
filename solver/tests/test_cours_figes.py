"""
Des cours figés (verrouillés, ou déjà placés quand on complète l'existant) que le solveur ne
remet jamais en cause, même quand ils se chevauchent : la génération place quand même le reste.
"""

from __future__ import annotations

from test_generation_baseline import SALLE, cours, generer


def test_deux_cours_figes_au_meme_moment_n_empechent_pas_la_generation() -> None:
    # Même enseignant, même salle, même heure : interdit pour le solveur, mais choisi à la main.
    premier = cours(1, duree=2.0, id_jour=0, heure_debut="08:00", salles_requises=[SALLE])
    second = cours(2, duree=2.0, id_jour=0, heure_debut="08:00", salles_requises=[SALLE])
    a_placer = cours(3, duree=1.5)

    resultat = generer([premier, second, a_placer])

    assert resultat["errors"] == []
    assert {e["slotId"] for e in resultat["events"]} == {1, 2, 3}


def test_un_cours_a_placer_evite_le_creneau_des_cours_figes() -> None:
    premier = cours(1, duree=2.0, id_jour=0, heure_debut="08:00", salles_requises=[SALLE])
    second = cours(2, duree=2.0, id_jour=0, heure_debut="08:00", salles_requises=[SALLE])
    a_placer = cours(3, duree=1.5)

    evenements = {e["slotId"]: e for e in generer([premier, second, a_placer])["events"]}

    place = evenements[3]
    assert not (place["dayIndex"] == 0 and place["startTime"] < "10:00")
