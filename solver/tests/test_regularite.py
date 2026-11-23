"""
Mêmes créneaux que la semaine précédente : une préférence légère (poids 1 par cours déplacé), qui
départage deux placements équivalents sans l'emporter sur les autres préférences.
"""

from __future__ import annotations

import contextlib
import io
from typing import Any, Dict, List, Optional

from generation import do_generation
from models.cours import Cours
from models.groupe import TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from orchestration.grille import HORAIRE_TO_INDEX
from orchestration.indisponibilites import Indisponibilites
from orchestration.modele import ModeleEdt
from orchestration.options import Options
from orchestration.variables import creer_variables
from planning.regularite import CreneauxPrecedents, ajouter_penalites_regularite, cle_cours
from test_generation_baseline import ENSEIGNANT, SALLE, cours

MARDI, JEUDI = 1, 3


def precedents_de(c: Cours, *creneaux: tuple[int, str]) -> CreneauxPrecedents:
    cle = cle_cours(c)
    assert cle is not None
    return {cle: set(creneaux)}


def generer(
    liste: List[Cours],
    precedents: Optional[CreneauxPrecedents],
    indispos: Optional[List[IndisponibiliteEnseignant]] = None,
    **options: Any,
) -> Dict[str, Any]:
    with contextlib.redirect_stdout(io.StringIO()):
        return do_generation(
            liste, [SALLE], indispos or [], [], options or None, creneaux_precedents=precedents
        )


def test_la_cle_d_un_cours_est_son_enseignement_son_type_et_son_public() -> None:
    assert cle_cours(cours(1)) == (101, "TD", TypeGroupe.GROUPE, 11)


def test_un_cours_reprend_son_creneau_de_la_semaine_precedente() -> None:
    # Rien d'autre ne départage : une seule salle, aucun autre cours
    c = cours(1)

    [evenement] = generer([c], precedents_de(c, (MARDI, "10:00")))["events"]

    assert (evenement["dayIndex"], evenement["startTime"]) == (MARDI, "10:00")


def test_le_jeudi_apres_midi_libre_l_emporte_sur_la_regularite() -> None:
    c = cours(1)

    [evenement] = generer([c], precedents_de(c, (JEUDI, "14:00")))["events"]

    assert not (evenement["dayIndex"] == JEUDI and evenement["startTime"] >= "12:30")


def test_tous_les_creneaux_de_la_semaine_precedente_comptent() -> None:
    # Le cours avait lieu deux fois : le créneau du jeudi après-midi est écarté, celui du lundi reste
    c = cours(1)

    [evenement] = generer([c], precedents_de(c, (JEUDI, "14:00"), (0, "09:00")))["events"]

    assert (evenement["dayIndex"], evenement["startTime"]) == (0, "09:00")


def _modele_avec_penalites(c: Cours, precedents: CreneauxPrecedents) -> ModeleEdt:
    options = Options.depuis_demande(None)
    modele = ModeleEdt([c])
    with contextlib.redirect_stdout(io.StringIO()):
        creer_variables(modele, [SALLE], Indisponibilites([], [], options), options)
    ajouter_penalites_regularite(modele, precedents)
    return modele


def test_seuls_les_departs_hors_des_creneaux_habituels_sont_penalises() -> None:
    c = cours(1)

    modele = _modele_avec_penalites(c, precedents_de(c, (MARDI, "10:00")))

    habituel = modele.course_day_start_map[(0, MARDI, HORAIRE_TO_INDEX["10:00"])]
    tous = modele.course_assignments[0]
    assert len(modele.penalites.regularite) == len(tous) - len(habituel)
    assert not set(map(id, habituel)) & set(map(id, modele.penalites.regularite))


def test_un_cours_absent_la_semaine_precedente_n_est_pas_penalise() -> None:
    autre = cours(2)

    modele = _modele_avec_penalites(cours(1), precedents_de(autre, (MARDI, "10:00")))

    assert modele.penalites.regularite == []


def test_la_preference_desactivee_ne_penalise_rien() -> None:
    # Le cours avait lieu le mardi à 10:00 : désactivée, la préférence ne l'y ramène pas, il est
    # placé exactement comme sans semaine précédente.
    #
    # L'enseignant n'est disponible que le jeudi de 08:00 à 09:30 : un seul créneau est possible,
    # ce qui évite de comparer deux résolutions à choix multiples et à égalité parfaite (sans cette
    # contrainte, CP-SAT peut retenir un jour différent d'une résolution à l'autre, notamment selon
    # le nombre de cœurs du poste qui résout).
    c = cours(1)
    indispos = [
        IndisponibiliteEnseignant(i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(
            [Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.VENDREDI, Jour.SAMEDI]
        )
    ] + [IndisponibiliteEnseignant(5, ENSEIGNANT.code, Jour.JEUDI, "09:30", "19:30")]

    sans = generer([c], None, indispos)["events"]
    desactivee = generer(
        [c], precedents_de(c, (MARDI, "10:00")), indispos, USE_PREF_SAME_AS_PREVIOUS_WEEK=False
    )["events"]

    assert [(e["dayIndex"], e["startTime"]) for e in desactivee] == [
        (e["dayIndex"], e["startTime"]) for e in sans
    ]
