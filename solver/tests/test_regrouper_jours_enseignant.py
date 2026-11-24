"""
Tests de la préférence flexible « Regrouper les cours des enseignants » (USE_PREF_TEACHER_FEW_DAYS).

Dans chaque situation, un enseignant a deux cours d'1h30 et un seul tient le lundi matin (8h-9h30) :
les regrouper oblige à les mettre ensemble un autre jour, à une heure un peu moins bonne.

1. Jeudi 14h-17h (« Pas de jeudi après-midi » : 8 par cours placé) :
   séparés = 2 jours + 8, regroupés = 1 jour + 16. Un jour de présence (50 ou 120) l'emporte : les
   cours sont regroupés pour tout enseignant, et séparés sans la préférence.
2. Mardi 15h-18h (« Éviter 17h30-19h30 » : 100 par demi-heure) :
   séparés = 2 jours, regroupés = 1 jour + 100. Seul le jour d'un vacataire (120) coûte plus que la
   demi-heure tardive : on regroupe pour un vacataire, pas pour un permanent (50).
"""

from __future__ import annotations

from typing import List, Tuple

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from tests.categories import ENSEIGNANT, VACATAIRE
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from optimisation.regrouper_jours_enseignant import analyser_jours_presence_enseignants

VACATAIRE = Enseignant(1, "VAC", "Vacataire", "Jean", **VACATAIRE)
PERMANENT = Enseignant(2, "PER", "Permanent", "Paul", **ENSEIGNANT)
GROUPE_G1 = Groupe(1, "BUT1 G1", 20, type=TypeGroupe.GROUPE)
SALLE_A = Salle(1, "101", 30, 0, 30)

LUNDI, MARDI, JEUDI = 0, 1, 3

# Plages d'indisponibilité : (jour, début, fin)
Plages = List[Tuple[Jour, str, str]]
JOURS_BLOQUES: Plages = [
    (Jour.MERCREDI, "08:00", "19:30"),
    (Jour.VENDREDI, "08:00", "19:30"),
    (Jour.SAMEDI, "08:00", "19:30"),
    (Jour.LUNDI, "09:30", "19:30"),
]
LIBRE_JEUDI_APREM: Plages = [
    *JOURS_BLOQUES,
    (Jour.MARDI, "08:00", "19:30"),
    (Jour.JEUDI, "08:00", "14:00"),
    (Jour.JEUDI, "17:00", "19:30"),
]
LIBRE_MARDI_FIN_DE_JOURNEE: Plages = [
    *JOURS_BLOQUES,
    (Jour.MARDI, "08:00", "15:00"),
    (Jour.MARDI, "18:00", "19:30"),
    (Jour.JEUDI, "08:00", "19:30"),
]


def cours_de(id_cours: int, enseignant: Enseignant) -> Cours:
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", f"Matiere {id_cours}"),
        [GROUPE_G1],
        TypeCours.TD,
        [enseignant],
        1.5,
    )


def jours_places(enseignant: Enseignant, plages: Plages, regrouper: bool = True) -> List[int]:
    indispos = [
        IndisponibiliteEnseignant(i, enseignant.code, jour, debut, fin)
        for i, (jour, debut, fin) in enumerate(plages)
    ]
    resultat = do_generation(
        [cours_de(1, enseignant), cours_de(2, enseignant)],
        [SALLE_A],
        indispos,
        [],
        constraints={"USE_PREF_TEACHER_FEW_DAYS": regrouper},
    )
    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2
    return sorted(evt["dayIndex"] for evt in resultat["events"])


def test_les_cours_d_un_vacataire_sont_regroupes_sur_un_jour() -> None:
    assert jours_places(VACATAIRE, LIBRE_JEUDI_APREM) == [JEUDI, JEUDI]


def test_les_cours_d_un_permanent_sont_regroupes_sur_un_jour() -> None:
    assert jours_places(PERMANENT, LIBRE_JEUDI_APREM) == [JEUDI, JEUDI]


def test_sans_la_preference_les_cours_sont_separes() -> None:
    assert jours_places(VACATAIRE, LIBRE_JEUDI_APREM, regrouper=False) == [LUNDI, JEUDI]


def test_un_vacataire_est_regroupe_quitte_a_finir_apres_17h30() -> None:
    assert jours_places(VACATAIRE, LIBRE_MARDI_FIN_DE_JOURNEE) == [MARDI, MARDI]


def test_un_permanent_n_est_pas_regroupe_si_cela_le_fait_finir_apres_17h30() -> None:
    assert jours_places(PERMANENT, LIBRE_MARDI_FIN_DE_JOURNEE) == [LUNDI, MARDI]


def test_analyser_jours_presence_enseignants_compte_les_jours() -> None:
    c1, c2, c3 = cours_de(1, VACATAIRE), cours_de(2, VACATAIRE), cours_de(3, PERMANENT)
    events = [
        {"slotId": 1, "dayIndex": LUNDI, "teacherIds": [VACATAIRE.id]},
        {"slotId": 2, "dayIndex": JEUDI, "teacherIds": [VACATAIRE.id]},
        {"slotId": 3, "dayIndex": MARDI, "teacherIds": [PERMANENT.id]},
    ]

    messages = analyser_jours_presence_enseignants(events, [c1, c2, c3])

    assert any("Jean Vacataire (vient de l'extérieur) : 2 jour(s) de présence" in m for m in messages)
    assert any("Paul Permanent : 1 jour(s) de présence" in m for m in messages)
    assert messages[-1] == "[Jours enseignants] Bilan : 3 jour(s) de présence pour 2 enseignant(s)."
