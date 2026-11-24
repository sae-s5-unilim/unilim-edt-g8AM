"""
Tests de l'équilibre du volume horaire hebdomadaire entre sous-groupes d'une promotion.
"""

from __future__ import annotations

from collections import defaultdict

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle

SALLE_1 = Salle(1, "B201", 40, 20, 40)
SALLE_2 = Salle(2, "B202", 40, 20, 40)
MATIERE = Matiere(1, "R1.01", "Initiation au développement")


def _heures_par_sous_groupe(events: list[dict], cours_liste: list[Cours]) -> dict[str, float]:
    cours_par_id = {c.id: c for c in cours_liste}
    heures: dict[str, float] = defaultdict(float)
    for ev in events:
        c = cours_par_id[ev["slotId"]]
        for g in c.groupes:
            cibles = [sg.nom for sg in g.get_all_sous_groupes()] if g.sous_groupes else [g.nom]
            for nom in cibles:
                heures[nom] += c.duree
    return heures


def test_repartit_equitablement_les_cours_en_cas_de_penurie() -> None:
    """
    G1A et G1B ont chacun 2 cours de 2h avec le même enseignant, disponible seulement 4h
    dans la semaine (lundi 08:00-12:00). Le solveur doit placer 1 cours pour G1A et 1 pour G1B
    (2h chacun) plutôt que 2 cours pour l'un (4h) et 0 pour l'autre.
    """
    g1a = Groupe(1, "G1A", 15, type=TypeGroupe.SOUS_GROUPE)
    g1b = Groupe(2, "G1B", 15, type=TypeGroupe.SOUS_GROUPE)
    ens = Enseignant(1, "ENS1", "Dupont", "Jean")

    # Disponible uniquement le lundi matin (08:00 - 12:00) -> 2 créneaux de 2h possibles
    indispos = [IndisponibiliteEnseignant(1, "ENS1", Jour.LUNDI, "12:00", "19:30")] + [
        IndisponibiliteEnseignant(2 + i, "ENS1", jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    cours_liste = [
        Cours(1, MATIERE, [g1a], TypeCours.TP, [ens], 2.0),
        Cours(2, MATIERE, [g1a], TypeCours.TP, [ens], 2.0),
        Cours(3, MATIERE, [g1b], TypeCours.TP, [ens], 2.0),
        Cours(4, MATIERE, [g1b], TypeCours.TP, [ens], 2.0),
    ]

    resultat = do_generation(cours_liste, [SALLE_1, SALLE_2], indispos, [], None)

    assert len(resultat["events"]) == 2
    heures = _heures_par_sous_groupe(resultat["events"], cours_liste)
    assert heures["G1A"] == 2.0
    assert heures["G1B"] == 2.0


def test_ne_sacrifie_jamais_un_cours_placable_pour_equilibrer() -> None:
    """
    Si G1B a un cours impossible à placer (enseignant indisponible toute la semaine),
    le solveur doit tout de même placer les 2 cours de G1A (4h) sans en sacrifier un.
    """
    g1a = Groupe(1, "G1A", 15, type=TypeGroupe.SOUS_GROUPE)
    g1b = Groupe(2, "G1B", 15, type=TypeGroupe.SOUS_GROUPE)
    ens_dispo = Enseignant(1, "DISPO", "Martin", "Paul")
    ens_absent = Enseignant(2, "ABS", "Durand", "Luc")

    indispos = [
        IndisponibiliteEnseignant(1 + i, "ABS", jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    cours_liste = [
        Cours(1, MATIERE, [g1a], TypeCours.TP, [ens_dispo], 2.0),
        Cours(2, MATIERE, [g1a], TypeCours.TP, [ens_dispo], 2.0),
        Cours(3, MATIERE, [g1b], TypeCours.TP, [ens_absent], 2.0),
    ]

    resultat = do_generation(cours_liste, [SALLE_1], indispos, [], None)

    heures = _heures_par_sous_groupe(resultat["events"], cours_liste)
    assert heures["G1A"] == 4.0
    assert heures["G1B"] == 0.0


def test_prend_en_compte_les_cours_deja_places_et_la_hierarchie() -> None:
    """
    G1A a déjà un cours fixé de 2h le mardi. G1A et G1B ont chacun un cours de 2h à placer
    avec un enseignant disponible seulement 2h (lundi 08:00-10:00). Le solveur doit privilégier
    le cours de G1B pour que G1A et G1B finissent tous deux à 4h.
    """
    g1a = Groupe(1, "G1A", 15, type=TypeGroupe.SOUS_GROUPE)
    g1b = Groupe(2, "G1B", 15, type=TypeGroupe.SOUS_GROUPE)
    g1 = Groupe(3, "G1", 30, sous_groupes=[g1a, g1b], type=TypeGroupe.GROUPE)
    ens_fixe = Enseignant(1, "FIXE", "A", "A")
    ens_conflit = Enseignant(2, "CONF", "B", "B")

    indispos = [IndisponibiliteEnseignant(1, "CONF", Jour.LUNDI, "10:00", "19:30")] + [
        IndisponibiliteEnseignant(2 + i, "CONF", jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ]

    cours_liste = [
        # Cours fixé pour G1A (2h le mardi)
        Cours(1, MATIERE, [g1a], TypeCours.TP, [ens_fixe], 2.0, id_jour=1, heure_debut="08:00"),
        # Cours commun pour G1 (2h) -> profite aux deux sous-groupes
        Cours(2, MATIERE, [g1], TypeCours.TD, [ens_fixe], 2.0),
        # Un seul de ces deux cours peut être placé (CONF n'a que 2h)
        Cours(3, MATIERE, [g1a], TypeCours.TP, [ens_conflit], 2.0),
        Cours(4, MATIERE, [g1b], TypeCours.TP, [ens_conflit], 2.0),
    ]

    resultat = do_generation(cours_liste, [SALLE_1, SALLE_2], indispos, [], None)

    heures = _heures_par_sous_groupe(resultat["events"], cours_liste)
    assert heures["G1A"] == 4.0
    assert heures["G1B"] == 4.0
