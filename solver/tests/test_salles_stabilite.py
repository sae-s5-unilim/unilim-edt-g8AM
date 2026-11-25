"""
Tests de la stabilité et continuité des salles pour un enseignant (salles/stabilite_enseignant.py) :
1. Favoriser le maintien d'un enseignant dans la même salle pour ses cours consécutifs d'affilée.
2. Changer de salle sans bloquer la génération si une contrainte stricte l'impose :
   - Besoins en ordinateurs.
   - Interdiction formelle des amphithéâtres pour les TD/TP.
   - Salle requise ou occupée par un autre groupe.
3. Vérification de la flexibilité : la génération se fait sans erreur même si l'enseignant doit changer de salle.
"""

from __future__ import annotations

import contextlib
import io
from typing import Any

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from orchestration.indisponibilites import Indisponibilites
from orchestration.modele import ModeleEdt
from orchestration.options import Options
from orchestration.variables import creer_variables
from salles.stabilite_enseignant import (
    ajouter_penalites_stabilite_enseignant,
    analyser_changements_salles_enseignants,
)

# Les deux enseignants souhaitent rester dans la même salle : seuls ceux-là sont concernés
ENS_DUPOND = Enseignant(1, "DUP", "Dupond", "Jean", veut_meme_salle=True)
ENS_MARTIN = Enseignant(2, "MAR", "Martin", "Claire", veut_meme_salle=True)
ENS_INDIFFERENT = Enseignant(3, "IND", "Indifférent", "Paul")

SALLE_TD_A = Salle(1, "101", 30, 0, 30)
SALLE_TD_B = Salle(2, "102", 30, 0, 30)
SALLE_INFO = Salle(3, "Info1", 30, 20, 30)
AMPHI = Salle(16, "AmpA", 120, 0, 120)


def cours_td(
    id_cours: int,
    effectif: int = 20,
    enseignant: Enseignant = ENS_DUPOND,
    duree: float = 2.0,
    ordinateurs_requis: bool = False,
    nom_groupe: str = "G1",
    id_jour: int | None = None,
    heure_debut: str | None = None,
) -> Cours:
    groupe = Groupe(id_cours, f"BUT1 {nom_groupe}", effectif, type=TypeGroupe.GROUPE)
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Algo"),
        [groupe],
        TypeCours.TD,
        [enseignant],
        duree,
        ordinateurs_requis=ordinateurs_requis,
        id_jour=id_jour,
        heure_debut=heure_debut,
    )


def cours_cm_promo(
    id_cours: int = 99,
    effectif: int = 80,
    enseignant: Enseignant = ENS_DUPOND,
    duree: float = 2.0,
) -> Cours:
    promo = Groupe(id_cours, "BUT1", effectif, type=TypeGroupe.PROMOTION)
    return Cours(
        id_cours,
        Matiere(id_cours, "R100", "Maths"),
        [promo],
        TypeCours.CM,
        [enseignant],
        duree,
    )


def test_enseignant_garde_la_meme_salle_pour_cours_consecutifs() -> None:
    # Jean Dupond a c1 fixé le lundi 08:00-10:00 en salle 101.
    # Il a un deuxième cours c2 (10:00-12:00) le même jour.
    # Deux salles de TD équivalentes sont disponibles (101 et 102).
    # Avec USE_PREF_TEACHER_SAME_ROOM activé, c2 doit être placé en salle 101 (même salle).
    c1 = Cours(
        1,
        Matiere(1, "R101", "Algo"),
        [Groupe(1, "BUT1 G1", 20, type=TypeGroupe.GROUPE)],
        TypeCours.TD,
        [ENS_DUPOND],
        2.0,
        salles_requises=[SALLE_TD_A],
        id_jour=0,
        heure_debut="08:00",
    )
    c2 = cours_td(2, effectif=20, enseignant=ENS_DUPOND, duree=2.0, nom_groupe="G2")

    indispos_ens = [
        IndisponibiliteEnseignant(1, ENS_DUPOND.code, Jour.MARDI, "08:00", "19:30"),
        IndisponibiliteEnseignant(2, ENS_DUPOND.code, Jour.MERCREDI, "08:00", "19:30"),
        IndisponibiliteEnseignant(3, ENS_DUPOND.code, Jour.JEUDI, "08:00", "19:30"),
        IndisponibiliteEnseignant(4, ENS_DUPOND.code, Jour.VENDREDI, "08:00", "19:30"),
    ]

    resultat = do_generation(
        [c1, c2],
        [SALLE_TD_A, SALLE_TD_B],
        indispos_ens,
        [],
        constraints={
            "USE_PREF_TEACHER_SAME_ROOM": True,
            "USE_PREF_COURSES_MORNING": True,
        },
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2

    # Trier par heure de début
    evts = sorted(resultat["events"], key=lambda e: (e["dayIndex"], e["startTime"]))
    assert evts[0]["dayIndex"] == 0
    assert evts[0]["startTime"] == "08:00"
    assert evts[0]["endTime"] == "10:00"
    assert evts[0]["roomIds"] == [SALLE_TD_A.id]

    # c2 est consécutif à 10:00 et choisit la même salle 101
    assert evts[1]["dayIndex"] == 0
    assert evts[1]["startTime"] == "10:00"
    assert evts[1]["roomIds"] == [SALLE_TD_A.id]

    # L'analyseur rapporte la conservation de la salle
    messages = analyser_changements_salles_enseignants(
        resultat["events"], [c1, c2], [SALLE_TD_A, SALLE_TD_B]
    )
    assert any("conserve la salle" in m for m in messages)


def test_changement_de_salle_si_ordinateurs_requis_au_second_cours() -> None:
    # Jean Dupond enchaîne un cours sans PC (TD) puis un cours nécessitant des PC (TP).
    # SALLE_TD_A n'a aucun PC. SALLE_INFO a 20 PC.
    # L'enseignant doit obligatoirement changer de salle sans bloquer la génération (« fait sans »).
    c1 = cours_td(
        1, effectif=20, enseignant=ENS_DUPOND, duree=2.0, ordinateurs_requis=False, nom_groupe="G1"
    )
    c2 = cours_td(
        2, effectif=20, enseignant=ENS_DUPOND, duree=2.0, ordinateurs_requis=True, nom_groupe="G2"
    )

    resultat = do_generation(
        [c1, c2],
        [SALLE_TD_A, SALLE_INFO],
        [],
        [],
        constraints={
            "USE_PREF_TEACHER_SAME_ROOM": True,
            "USE_CONSTRAINT_ROOM_TOO_SMALL_PC": True,
            "USE_PREF_GROUP_COURSES": True,
        },
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2

    evts_par_id = {e["slotId"]: e for e in resultat["events"]}
    # c2 requiert des PC, il DOIT être dans SALLE_INFO
    assert evts_par_id[2]["roomIds"] == [SALLE_INFO.id]


def test_changement_de_salle_apres_un_amphi_car_td_interdit_en_amphi() -> None:
    # Jean Dupond fait un CM en amphi pour la promo, puis un TD pour le groupe G1.
    # Le TD ne peut pas rester dans l'amphi (règle stricte amphis).
    # Le solveur doit placer le TD dans une salle classique sans bloquer.
    c_cm = cours_cm_promo(99, effectif=80, enseignant=ENS_DUPOND, duree=2.0)
    c_td = cours_td(1, effectif=20, enseignant=ENS_DUPOND, duree=2.0, nom_groupe="G1")

    resultat = do_generation(
        [c_cm, c_td],
        [AMPHI, SALLE_TD_A],
        [],
        [],
        constraints={"USE_PREF_TEACHER_SAME_ROOM": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2

    evts_par_id = {e["slotId"]: e for e in resultat["events"]}
    assert evts_par_id[99]["roomIds"] == [AMPHI.id]
    assert evts_par_id[1]["roomIds"] == [SALLE_TD_A.id]


def test_changement_de_salle_si_salle_deja_occupee_par_un_autre_cours() -> None:
    # Jean Dupond a 2 cours c1 et c2.
    # Claire Martin a un cours c3 qui occupe SALLE_TD_A sur le créneau où Dupond donne c2.
    # Dupond doit se rabattre sur SALLE_TD_B pour c2 sans échec de génération.
    c1 = cours_td(1, effectif=20, enseignant=ENS_DUPOND, duree=2.0, nom_groupe="G1")
    c2 = cours_td(2, effectif=20, enseignant=ENS_DUPOND, duree=2.0, nom_groupe="G2")
    c3 = cours_td(3, effectif=20, enseignant=ENS_MARTIN, duree=2.0, nom_groupe="G3")

    resultat = do_generation(
        [c1, c2, c3],
        [SALLE_TD_A, SALLE_TD_B],
        [],
        [],
        constraints={"USE_PREF_TEACHER_SAME_ROOM": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 3


def test_preference_desactivable() -> None:
    # Lorsque la préférence est désactivée, aucune contrainte/pénalité de stabilité n'est injectée
    c1 = cours_td(1, effectif=20, enseignant=ENS_DUPOND, duree=2.0, nom_groupe="G1")
    c2 = cours_td(2, effectif=20, enseignant=ENS_DUPOND, duree=2.0, nom_groupe="G2")

    resultat = do_generation(
        [c1, c2],
        [SALLE_TD_A, SALLE_TD_B],
        [],
        [],
        constraints={"USE_PREF_TEACHER_SAME_ROOM": False},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2


def test_best_effort_multiples_enseignants_partiellement_satisfait() -> None:
    # Deux enseignants ont des cours consécutifs :
    # - Dupond : c1 fixé en salle TD 101 à 08:00, c2 à placer à 10:00 (TD standard -> peut rester en 101).
    # - Martin : c3 fixé en salle TD 102 à 08:00, c4 à placer à 10:00 (TP info -> doit changer vers Info1).
    # Le solveur fonctionne en "best-effort" : il maintient Dupond dans la même salle et fait
    # changer Martin sans bloquer la génération.
    c1 = Cours(
        1,
        Matiere(1, "R101", "Algo"),
        [Groupe(1, "BUT1 G1", 20, type=TypeGroupe.GROUPE)],
        TypeCours.TD,
        [ENS_DUPOND],
        2.0,
        salles_requises=[SALLE_TD_A],
        id_jour=0,
        heure_debut="08:00",
    )
    c2 = cours_td(2, effectif=20, enseignant=ENS_DUPOND, duree=2.0, nom_groupe="G2")

    c3 = Cours(
        3,
        Matiere(3, "R103", "Dev"),
        [Groupe(3, "BUT1 G3", 20, type=TypeGroupe.GROUPE)],
        TypeCours.TD,
        [ENS_MARTIN],
        2.0,
        salles_requises=[SALLE_TD_B],
        id_jour=0,
        heure_debut="08:00",
    )
    c4 = cours_td(
        4, effectif=20, enseignant=ENS_MARTIN, duree=2.0, nom_groupe="G4", ordinateurs_requis=True
    )

    indispos_ens = []
    for jour in [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI]:
        indispos_ens.append(
            IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, jour, "08:00", "19:30")
        )
        indispos_ens.append(
            IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, jour, "08:00", "19:30")
        )
    # Bloquer l'après-midi du lundi pour forcer c2 et c4 sur le créneau 10:00-12:00
    indispos_ens.append(
        IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, Jour.LUNDI, "12:00", "19:30")
    )
    indispos_ens.append(
        IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, Jour.LUNDI, "12:00", "19:30")
    )

    resultat = do_generation(
        [c1, c2, c3, c4],
        [SALLE_TD_A, SALLE_TD_B, SALLE_INFO],
        indispos_ens,
        [],
        constraints={"USE_PREF_TEACHER_SAME_ROOM": True, "USE_CONSTRAINT_ROOM_TOO_SMALL_PC": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 4

    evts = {e["slotId"]: e for e in resultat["events"]}
    # Dupond conserve sa salle pour ses deux cours consécutifs (SALLE_TD_A)
    assert evts[1]["roomIds"] == [SALLE_TD_A.id]
    assert evts[2]["roomIds"] == [SALLE_TD_A.id]
    # Martin commence en SALLE_TD_B puis change vers SALLE_INFO pour le besoin machine
    assert evts[3]["roomIds"] == [SALLE_TD_B.id]
    assert evts[4]["roomIds"] == [SALLE_INFO.id]


def _penalites_de_stabilite(enseignant: Enseignant) -> int:
    """Nombre de pénalités de changement de salle créées pour un cours de 2 h de cet enseignant."""
    options = Options.depuis_demande(None)
    modele = ModeleEdt(
        [cours_td(1, effectif=20, enseignant=enseignant, duree=2.0, nom_groupe="G1")]
    )
    with contextlib.redirect_stdout(io.StringIO()):
        creer_variables(
            modele, [SALLE_TD_A, SALLE_TD_B], Indisponibilites([], [], options), options
        )
        ajouter_penalites_stabilite_enseignant(modele, options)
    return len(modele.penalites.changement_salle_enseignant)


def test_un_enseignant_qui_ne_le_souhaite_pas_n_est_pas_concerne() -> None:
    assert _penalites_de_stabilite(ENS_DUPOND) > 0
    assert _penalites_de_stabilite(ENS_INDIFFERENT) == 0


def test_le_rapport_ne_parle_que_des_enseignants_concernes() -> None:
    def evenement(
        slot_id: int, debut: str, fin: str, salle_id: int, teacher_id: int
    ) -> dict[str, Any]:
        return {
            "slotId": slot_id,
            "dayIndex": 0,
            "startTime": debut,
            "endTime": fin,
            "roomIds": [salle_id],
            "teacherIds": [teacher_id],
        }

    cours_a = cours_td(1, effectif=20, enseignant=ENS_INDIFFERENT, duree=1.0, nom_groupe="G1")
    cours_b = cours_td(2, effectif=20, enseignant=ENS_INDIFFERENT, duree=1.0, nom_groupe="G2")
    evenements = [
        evenement(1, "08:00", "09:00", SALLE_TD_A.id, ENS_INDIFFERENT.id),
        evenement(2, "09:00", "10:00", SALLE_TD_B.id, ENS_INDIFFERENT.id),
    ]

    messages = analyser_changements_salles_enseignants(
        evenements, [cours_a, cours_b], [SALLE_TD_A, SALLE_TD_B]
    )

    assert not any("Indifférent" in message for message in messages)
