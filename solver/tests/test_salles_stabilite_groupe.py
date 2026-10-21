"""
Tests de la continuité et stabilité des salles pour un groupe d'étudiants (salles/stabilite_groupe.py) :
1. Favoriser le maintien d'un groupe d'étudiants dans la même salle pour ses cours consécutifs (ex: TD puis SAE).
2. Changer de salle sans bloquer la génération (best-effort / « fait sans ») si :
   - Des postes informatiques / ordinateurs sont requis.
   - Le cours précédent était un CM en amphi (TD en amphi strictement interdit).
   - La salle est occupée par un autre groupe ayant besoin des ressources.
3. Vérification de la cohabitation avec les autres contraintes (machines, places, surplus, amphis).
4. Possibilité de désactiver la préférence.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from orchestration.grille import jours
from salles.stabilite_groupe import analyser_changements_salles_groupes

ENS_DUPOND = Enseignant(1, "DUP", "Dupond", "Jean")
ENS_MARTIN = Enseignant(2, "MAR", "Martin", "Claire")

SALLE_TD_A = Salle(1, "101", 30, 0, 30)
SALLE_TD_B = Salle(2, "102", 30, 0, 30)
SALLE_INFO = Salle(3, "Info1", 30, 20, 30)
AMPHI = Salle(16, "AmpA", 120, 0, 120)

GROUPE_G1 = Groupe(1, "BUT1 G1", 20, type=TypeGroupe.GROUPE)
GROUPE_G2 = Groupe(2, "BUT1 G2", 20, type=TypeGroupe.GROUPE)
PROMO_BUT1 = Groupe(99, "BUT1", 80, type=TypeGroupe.PROMOTION)


def cours_groupe(
    id_cours: int,
    type_cours: TypeCours = TypeCours.TD,
    groupe: Groupe = GROUPE_G1,
    enseignant: Enseignant = ENS_DUPOND,
    duree: float = 2.0,
    ordinateurs_requis: bool = False,
    id_jour: Optional[int] = None,
    heure_debut: Optional[str] = None,
    salles_requises: Optional[List[Salle]] = None,
) -> Cours:
    return Cours(
        id_cours,
        Matiere(id_cours, f"R10{id_cours}", "Info"),
        [groupe],
        type_cours,
        [enseignant],
        duree,
        salles_requises=salles_requises,
        ordinateurs_requis=ordinateurs_requis,
        id_jour=id_jour,
        heure_debut=heure_debut,
    )


def test_groupe_garde_la_meme_salle_pour_cours_consecutifs() -> None:
    # Le groupe G1 a deux cours consécutifs le lundi matin :
    # - c1 : TD (08:00-10:00) avec Dupond en salle 101 (fixé)
    # - c2 : SAE (10:00-12:00) avec Martin à placer
    # Deux salles équivalentes (101 et 102) sont disponibles.
    # Avec USE_PREF_GROUP_SAME_ROOM, c2 doit être placé dans la salle 101.
    c1 = cours_groupe(
        1,
        TypeCours.TD,
        groupe=GROUPE_G1,
        enseignant=ENS_DUPOND,
        duree=2.0,
        id_jour=0,
        heure_debut="08:00",
        salles_requises=[SALLE_TD_A],
    )
    c2 = cours_groupe(2, TypeCours.SAE, groupe=GROUPE_G1, enseignant=ENS_MARTIN, duree=2.0)

    # Indisponibilités pour forcer c2 sur le créneau 10:00-12:00 le lundi
    indispos_ens = []
    for jour in [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI]:
        indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, jour, "08:00", "19:30"))
    indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, Jour.LUNDI, "12:00", "19:30"))

    resultat = do_generation(
        [c1, c2],
        [SALLE_TD_A, SALLE_TD_B],
        indispos_ens,
        [],
        constraints={"USE_PREF_GROUP_SAME_ROOM": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2

    evts_par_id = {e["slotId"]: e for e in resultat["events"]}
    assert evts_par_id[1]["roomIds"] == [SALLE_TD_A.id]
    # c2 (SAE de G1) reste dans la salle 101 où G1 a eu son cours précédent
    assert evts_par_id[2]["roomIds"] == [SALLE_TD_A.id]


def test_changement_de_salle_groupe_si_machines_requises() -> None:
    # G1 a un TD sans PC en salle 101, suivi d'une SAE qui nécessite des PC.
    # SALLE_TD_A (101) n'a pas de PC, SALLE_INFO a des PC.
    # Le solveur doit placer la SAE dans SALLE_INFO sans erreur de génération.
    c1 = cours_groupe(
        1,
        TypeCours.TD,
        groupe=GROUPE_G1,
        enseignant=ENS_DUPOND,
        duree=2.0,
        id_jour=0,
        heure_debut="08:00",
        salles_requises=[SALLE_TD_A],
    )
    c2 = cours_groupe(
        2,
        TypeCours.SAE,
        groupe=GROUPE_G1,
        enseignant=ENS_MARTIN,
        duree=2.0,
        ordinateurs_requis=True,
    )

    indispos_ens = []
    for jour in [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI]:
        indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, jour, "08:00", "19:30"))
    indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, Jour.LUNDI, "12:00", "19:30"))

    resultat = do_generation(
        [c1, c2],
        [SALLE_TD_A, SALLE_INFO],
        indispos_ens,
        [],
        constraints={"USE_PREF_GROUP_SAME_ROOM": True, "USE_CONSTRAINT_ROOM_TOO_SMALL_PC": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2

    evts_par_id = {e["slotId"]: e for e in resultat["events"]}
    assert evts_par_id[1]["roomIds"] == [SALLE_TD_A.id]
    # Besoin de machines : G1 se déplace en salle informatique
    assert evts_par_id[2]["roomIds"] == [SALLE_INFO.id]


def test_changement_de_salle_groupe_si_salle_occupee_par_autre_cours() -> None:
    # G1 a c1 fixé en salle 101 de 08:00 à 10:00.
    # À 10:00, un autre groupe G2 occupe la salle 101.
    # G1 doit basculer sur la salle 102 pour c2 sans faire échouer la génération.
    c1 = cours_groupe(
        1,
        TypeCours.TD,
        groupe=GROUPE_G1,
        enseignant=ENS_DUPOND,
        duree=2.0,
        id_jour=0,
        heure_debut="08:00",
        salles_requises=[SALLE_TD_A],
    )
    c2 = cours_groupe(2, TypeCours.SAE, groupe=GROUPE_G1, enseignant=ENS_DUPOND, duree=2.0)
    c3 = cours_groupe(
        3,
        TypeCours.TD,
        groupe=GROUPE_G2,
        enseignant=ENS_MARTIN,
        duree=2.0,
        id_jour=0,
        heure_debut="10:00",
        salles_requises=[SALLE_TD_A],
    )

    indispos_ens = []
    for jour in [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI]:
        indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, jour, "08:00", "19:30"))
    indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, Jour.LUNDI, "12:00", "19:30"))

    resultat = do_generation(
        [c1, c2, c3],
        [SALLE_TD_A, SALLE_TD_B],
        indispos_ens,
        [],
        constraints={"USE_PREF_GROUP_SAME_ROOM": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 3

    evts_par_id = {e["slotId"]: e for e in resultat["events"]}
    assert evts_par_id[1]["roomIds"] == [SALLE_TD_A.id]
    assert evts_par_id[3]["roomIds"] == [SALLE_TD_A.id]
    # G1 prend la salle 102 libre
    assert evts_par_id[2]["roomIds"] == [SALLE_TD_B.id]


def test_best_effort_multiples_groupes_partiellement_satisfait() -> None:
    # Deux groupes ont des cours consécutifs :
    # - G1 : c1 en TD salle 101, puis c2 en SAE (peut rester en 101).
    # - G2 : c3 en TD salle 102, puis c4 avec besoin en PC (doit changer vers Info1).
    # Le solveur fonctionne en "best-effort" : il maintient G1 dans sa salle et fait changer G2
    # sans bloquer la génération.
    c1 = cours_groupe(
        1,
        TypeCours.TD,
        groupe=GROUPE_G1,
        enseignant=ENS_DUPOND,
        duree=2.0,
        id_jour=0,
        heure_debut="08:00",
        salles_requises=[SALLE_TD_A],
    )
    c2 = cours_groupe(2, TypeCours.SAE, groupe=GROUPE_G1, enseignant=ENS_DUPOND, duree=2.0)

    c3 = cours_groupe(
        3,
        TypeCours.TD,
        groupe=GROUPE_G2,
        enseignant=ENS_MARTIN,
        duree=2.0,
        id_jour=0,
        heure_debut="08:00",
        salles_requises=[SALLE_TD_B],
    )
    c4 = cours_groupe(
        4,
        TypeCours.SAE,
        groupe=GROUPE_G2,
        enseignant=ENS_MARTIN,
        duree=2.0,
        ordinateurs_requis=True,
    )

    indispos_ens = []
    for jour in [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI]:
        indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, jour, "08:00", "19:30"))
        indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, jour, "08:00", "19:30"))
    indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_DUPOND.code, Jour.LUNDI, "12:00", "19:30"))
    indispos_ens.append(IndisponibiliteEnseignant(len(indispos_ens), ENS_MARTIN.code, Jour.LUNDI, "12:00", "19:30"))

    resultat = do_generation(
        [c1, c2, c3, c4],
        [SALLE_TD_A, SALLE_TD_B, SALLE_INFO],
        indispos_ens,
        [],
        constraints={"USE_PREF_GROUP_SAME_ROOM": True, "USE_CONSTRAINT_ROOM_TOO_SMALL_PC": True},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 4

    evts = {e["slotId"]: e for e in resultat["events"]}
    # G1 conserve sa salle pour ses cours consécutifs
    assert evts[1]["roomIds"] == [SALLE_TD_A.id]
    assert evts[2]["roomIds"] == [SALLE_TD_A.id]
    # G2 commence en TD 102 puis change vers Info1 pour les machines
    assert evts[3]["roomIds"] == [SALLE_TD_B.id]
    assert evts[4]["roomIds"] == [SALLE_INFO.id]


def test_preference_groupe_desactivable() -> None:
    c1 = cours_groupe(
        1,
        TypeCours.TD,
        groupe=GROUPE_G1,
        enseignant=ENS_DUPOND,
        duree=2.0,
        id_jour=0,
        heure_debut="08:00",
        salles_requises=[SALLE_TD_A],
    )
    c2 = cours_groupe(2, TypeCours.SAE, groupe=GROUPE_G1, enseignant=ENS_DUPOND, duree=2.0)

    resultat = do_generation(
        [c1, c2],
        [SALLE_TD_A, SALLE_TD_B],
        [],
        [],
        constraints={"USE_PREF_GROUP_SAME_ROOM": False},
    )

    assert resultat["errors"] == []
    assert len(resultat["events"]) == 2
