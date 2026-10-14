"""Indisponibilités des enseignants et des salles, rangées par créneau pour être lues vite."""

from __future__ import annotations

from typing import Any, Callable, Dict, List, Sequence, Tuple

from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle
from orchestration.grid import CRANEAUX_COUNT, JOUR_TO_INDEX, index_debut, index_fin
from orchestration.options import Options


def build_unavailability_map(
    indispos: List[Any],
    key_getter: Callable[[Any], str],
    label: str,
    jour_to_index: Dict[Any, int],
) -> Dict[Tuple[str, int], List[bool]]:
    """
    Return a map (entity_code, day_index) -> boolean slots marking unavailable times.

    Une plage « de 14:00 à 16:00 » bloque [14:00, 16:00[ : un cours peut commencer à 16:00.
    """
    unavailability: Dict[Tuple[str, int], List[bool]] = {}
    for indispo in indispos:
        jour_idx = jour_to_index.get(indispo.jour)
        if jour_idx is None:
            continue
        debut_idx = index_debut(indispo.creneau_debut)
        fin_idx = index_fin(indispo.creneau_fin)
        if debut_idx is None or fin_idx is None:
            print(
                f"Erreur: plage {indispo.creneau_debut}-{indispo.creneau_fin} hors de la grille 08:00-19:30 pour {label}"
            )
            continue
        if fin_idx < debut_idx:
            debut_idx, fin_idx = fin_idx, debut_idx
        key = (key_getter(indispo), jour_idx)
        slots = unavailability.setdefault(key, [False] * CRANEAUX_COUNT)
        for idx in range(debut_idx, fin_idx):
            slots[idx] = True
    return unavailability


def plage_touche(start: int, end: int, debut: str, fin: str) -> bool:
    """Le cours [start, end[ (en créneaux) chevauche-t-il la plage [debut, fin[ ?"""
    d_idx, f_idx = index_debut(debut), index_fin(fin)
    if d_idx is None or f_idx is None:
        return False
    return start < f_idx and d_idx < end


def has_overlap(slots: List[bool], start: int, end: int) -> bool:
    return any(slots[idx] for idx in range(start, end))


class Indisponibilites:
    """
    Les indisponibilités d'une génération. Une contrainte désactivée ne bloque rien ; les listes
    brutes restent lisibles pour le diagnostic des cours non placés.
    """

    def __init__(
        self,
        enseignants: Sequence[IndisponibiliteEnseignant],
        salles: Sequence[IndisponibiliteSalle],
        options: Options,
    ) -> None:
        self.enseignants = list(enseignants)
        self.salles = list(salles)
        self._salles_actives = options.constraint_indispo_rooms
        self._par_enseignant = build_unavailability_map(
            self.enseignants,
            lambda indispo: indispo.enseignant_code,
            "enseignant",
            JOUR_TO_INDEX,
        ) if options.constraint_indispo_teachers else {}
        self._par_salle = build_unavailability_map(
            self.salles,
            lambda indispo: indispo.salle_numero,
            "salle",
            JOUR_TO_INDEX,
        ) if self._salles_actives else {}

    def enseignant_bloque(self, teacher_codes: Sequence[str], id_jour: int, start_idx: int, end_idx: int) -> bool:
        """Un des enseignants est-il indisponible sur [start_idx, end_idx[ ce jour-là ?"""
        for teacher_code in teacher_codes:
            slots = self._par_enseignant.get((teacher_code, id_jour))
            if slots and has_overlap(slots, start_idx, end_idx):
                return True
        return False

    def salle_indisponible(self, numero: str, id_jour: int, start_idx: int, end_idx: int) -> bool:
        if not self._salles_actives:
            return False
        salle_slots = self._par_salle.get((numero, id_jour))
        return bool(salle_slots) and has_overlap(salle_slots, start_idx, end_idx)
