"""
Génération d'un emploi du temps avec CP-SAT (OR-Tools).

`do_generation` enchaîne les étapes rangées dans `orchestration/` : chaque étape a son module, ce
fichier ne fait que les appeler dans l'ordre. Les noms réexportés ici restent ceux qu'importent
`worker.py` et les tests.
"""

from __future__ import annotations

import datetime
from typing import Any, Dict, List, Optional, Set, Tuple

from models.cours import Cours
from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle, PreferenceEnseignant
from models.salle import Salle
from orchestration.contraintes import ajouter_contraintes
from orchestration.grille import (
    CRANEAUX_COUNT,
    HORAIRE_TO_INDEX,
    PAUSE_PAR_DEFAUT,
    creneaux,
    duree_en_creneaux,
    indices_pause,
    jours,
    normalize_time,
)
from orchestration.indisponibilites import Indisponibilites
from orchestration.indisponibilites import build_unavailability_map as _build_unavailability_map
from orchestration.modele import ModeleEdt
from orchestration.options import DEFAULT_CONSTRAINTS, Options, resolve_constraints
from orchestration.preferences import ajouter_penalites_trous, construire_objectif
from orchestration.resultats import ecrire_trace, lire_resultat
from orchestration.variables import bloquer_cours_fixes, creer_variables
from planning.regularite import CreneauxPrecedents, ajouter_penalites_regularite

__all__ = [
    "CRANEAUX_COUNT",
    "DEFAULT_CONSTRAINTS",
    "HORAIRE_TO_INDEX",
    "_build_unavailability_map",
    "creneaux",
    "do_generation",
    "duree_en_creneaux",
    "jours",
    "normalize_time",
    "resolve_constraints",
]


def do_generation(
    cours: List[Cours],
    salles: List[Salle],
    indisponibilites_enseignants: List[IndisponibiliteEnseignant],
    indisponibilites_salles: List[IndisponibiliteSalle],
    constraints: Optional[Dict[str, bool]] = None,
    creneaux_precedents: Optional[CreneauxPrecedents] = None,
    cm_futurs: Optional[Set[int]] = None,
    jours_feries: Optional[Set[int]] = None,
    pause: Tuple[str, str, int] = PAUSE_PAR_DEFAUT,
    preferences_enseignants: Optional[List[PreferenceEnseignant]] = None,
    parametres: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    """
    `pause` : pause déjeuner de l'année, du lundi au vendredi (#232) : fenêtre et durée à garder
    libre d'affilée, ex. (« 12:00 », « 14:00 », 60).
    `parametres` : réglages numériques de la demande, ex. {"cmMaxHoursPerDay": 6} (#425).
    """
    tic = datetime.datetime.now()

    # Les réglages sont locaux à l'appel : deux générations successives ne se transmettent rien.
    options = Options.depuis_demande(constraints, jours_feries=jours_feries, parametres=parametres)
    indispos = Indisponibilites(
        indisponibilites_enseignants,
        indisponibilites_salles,
        options,
        preferences_enseignants or (),
    )
    debut_pause, fin_pause, minutes_pause = pause
    modele = ModeleEdt(cours, indices_pause(debut_pause, fin_pause), duree_en_creneaux(minutes_pause / 60))

    creer_variables(modele, salles, indispos, options)
    ajouter_penalites_trous(modele, options)
    if options.pref_same_as_previous_week and creneaux_precedents:
        ajouter_penalites_regularite(modele, creneaux_precedents)
    bloquer_cours_fixes(modele)
    ajouter_contraintes(modele, options)
    construire_objectif(modele, options, cm_futurs)

    solver, status = modele.resoudre()
    duration_seconds = round((datetime.datetime.now() - tic).total_seconds(), 2)
    resultat = lire_resultat(modele, solver, status, salles, indispos, options, duration_seconds=duration_seconds)
    ecrire_trace(resultat)

    print(f"Durée totale : {duration_seconds}s (statut : {resultat.get('statusLabel')})")
    return resultat
