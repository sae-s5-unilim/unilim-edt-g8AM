"""
Tests de caractérisation de `do_generation` : ils figent le comportement actuel des parties que
les autres tests ne couvrent pas (cours déjà placés, format d'un événement, limite d'heures des
enseignants, préférences), pour qu'un découpage du code ne le change pas sans qu'on le voie.

Ils décrivent ce que fait le solveur aujourd'hui, pas forcément ce qu'il devrait faire.
"""

from __future__ import annotations

from typing import Any

from generation import do_generation, jours
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from tests.categories import ENSEIGNANT_CHERCHEUR

SALLE = Salle(7, "B201", 40, 20, 40)
ENSEIGNANT = Enseignant(5, "ABC", "Nom", "Prénom")


def cours(
    id_cours: int = 1,
    type_cours: TypeCours = TypeCours.TD,
    duree: float = 1.5,
    enseignant: Enseignant = ENSEIGNANT,
    **placement: Any,
) -> Cours:
    groupe = Groupe(10 + id_cours, f"BUT1 G{id_cours}", 25, type=TypeGroupe.GROUPE, promotion_id=3)
    return Cours(
        id_cours,
        Matiere(100 + id_cours, f"R10{id_cours}", "Dev"),
        [groupe],
        type_cours,
        [enseignant],
        duree,
        **placement,
    )


def generer(liste: list[Cours], **options: Any) -> dict[str, Any]:
    return do_generation(liste, [SALLE], [], [], options or None)


def generer_avec_indispos(
    liste: list[Cours], indispos: list[IndisponibiliteEnseignant]
) -> dict[str, Any]:
    return do_generation(liste, [SALLE], indispos, [], None)


def test_un_evenement_porte_toutes_les_informations_lues_par_le_writer() -> None:
    resultat = generer([cours()])

    assert resultat["errors"] == []
    [evenement] = resultat["events"]
    heures = (evenement.pop("startTime"), evenement.pop("endTime"))
    jour = evenement.pop("dayIndex")
    assert evenement == {
        "slotId": 1,
        "teacherIds": [5],
        "roomIds": [7],
        "promotionId": 3,
        "groupId": 11,
        "subgroupId": None,
        "teachingId": 101,
        "duration": 1.5,
        "type": "TD",
        "isNeutralized": False,
        "isEvaluation": False,
        "isReplaced": False,
        "isAutonomous": False,
    }
    debut_h, debut_m = map(int, heures[0].split(":"))
    fin_h, fin_m = map(int, heures[1].split(":"))
    assert (fin_h * 60 + fin_m) - (debut_h * 60 + debut_m) == 90
    assert jours[jour] != Jour.SAMEDI


def test_un_cours_deja_place_est_rendu_tel_quel_et_bloque_son_enseignant() -> None:
    # L'enseignant n'est libre que le lundi de 08:00 à 12:00. Le cours déjà placé occupe
    # 08:00-10:00 : le second cours de 2 h ne peut aller qu'à 10:00.
    fixe = cours(1, duree=2.0, id_jour=0, heure_debut="08:00:00", salles_requises=[SALLE])
    a_placer = cours(2, duree=2.0)
    indispos = [IndisponibiliteEnseignant(1, "ABC", Jour.LUNDI, "12:00", "19:30")] + [
        IndisponibiliteEnseignant(2 + i, "ABC", jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    resultat = generer_avec_indispos([fixe, a_placer], indispos)

    assert resultat["errors"] == []
    par_cours = {e["slotId"]: e for e in resultat["events"]}
    assert par_cours[1]["isFixed"] is True
    assert (par_cours[1]["dayIndex"], par_cours[1]["startTime"], par_cours[1]["endTime"]) == (
        0,
        "08:00",
        "10:00",
    )
    assert par_cours[1]["roomIds"] == [7]
    assert "isFixed" not in par_cours[2]
    assert (par_cours[2]["dayIndex"], par_cours[2]["startTime"], par_cours[2]["endTime"]) == (
        0,
        "10:00",
        "12:00",
    )


def test_la_limite_hebdomadaire_laisse_de_cote_seulement_les_cours_en_trop() -> None:
    # 8 cours de 2 h pour un enseignant-chercheur limité à 15 h : 7 tiennent, 1 est refusé (#220).
    chercheur = Enseignant(9, "RCH", "Nom", "Prénom", **ENSEIGNANT_CHERCHEUR)
    liste = [cours(i, duree=2.0, enseignant=chercheur) for i in range(1, 9)]

    resultat = generer(liste)

    assert len(resultat["events"]) == 7
    assert len(resultat["errors"]) == 1


def test_sans_limite_hebdomadaire_tous_les_cours_sont_places() -> None:
    chercheur = Enseignant(9, "RCH", "Nom", "Prénom", **ENSEIGNANT_CHERCHEUR)
    liste = [cours(i, duree=2.0, enseignant=chercheur) for i in range(1, 9)]

    resultat = generer(liste, USE_CONSTRAINT_TEACHER_HOURS_LIMIT=False)

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 8


def test_les_preferences_par_defaut_evitent_la_fin_de_journee_et_le_jeudi_apres_midi() -> None:
    [evenement] = generer([cours(duree=2.0)])["events"]

    assert evenement["endTime"] <= "17:30"
    assert not (jours[evenement["dayIndex"]] == Jour.JEUDI and evenement["startTime"] >= "12:30")


def test_la_preference_cm_le_matin_place_le_cm_avant_midi() -> None:
    [evenement] = generer([cours(type_cours=TypeCours.CM)], USE_PREF_CM_MORNING=True)["events"]

    assert evenement["startTime"] < "12:00"
