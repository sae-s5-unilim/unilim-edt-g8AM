"""
Régularité d'une semaine à l'autre : un cours qui avait lieu la semaine précédente garde, si
possible, le même jour et la même heure. Préférence légère : elle départage deux placements
équivalents, elle ne l'emporte pas sur les autres préférences (jeudi après-midi libre...).

Un cours est reconnu d'une semaine à l'autre par son enseignement, son type (CM, TD, TP...) et
son public (promotion, groupe ou sous-groupe) : les créneaux prévisionnels, eux, changent
d'identifiant chaque semaine.
"""

from __future__ import annotations

from typing import Dict, Optional, Set, Tuple

from models.cours import Cours
from orchestration.grille import HORAIRE_TO_INDEX
from orchestration.modele import ModeleEdt

# (enseignement, type de cours, nature du public, identifiant du public)
CleCours = Tuple[int, str, str, int]
# Créneaux occupés la semaine précédente, par cours : {(jour, « HH:MM »)}
CreneauxPrecedents = Dict[CleCours, Set[Tuple[int, str]]]


def cle_cours(cours: Cours) -> Optional[CleCours]:
    """Ce qui identifie « le même cours » d'une semaine à l'autre ; None sans public connu."""
    if not cours.groupes:
        return None
    public = cours.groupes[0]
    return (cours.matiere.id, cours.type, public.type, public.id)


def ajouter_penalites_regularite(modele: ModeleEdt, precedents: CreneauxPrecedents) -> None:
    """
    Pénalise chaque départ possible qui ne reprend aucun créneau du cours la semaine précédente.
    Un seul départ par cours est retenu : un cours déplacé coûte donc la pénalité une seule fois.
    """
    for (id_cours, id_jour, start_idx), vars_list in modele.course_day_start_map.items():
        cle = cle_cours(modele.cours[id_cours])
        habituels = precedents.get(cle) if cle is not None else None
        if not habituels:
            # Cours absent la semaine précédente : rien à reproduire
            continue
        departs = {(jour, HORAIRE_TO_INDEX.get(heure)) for jour, heure in habituels}
        if (id_jour, start_idx) not in departs:
            modele.penalites.regularite.extend(vars_list)
