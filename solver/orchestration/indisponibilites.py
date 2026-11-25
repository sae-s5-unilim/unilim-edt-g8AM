"""Indisponibilités des enseignants et des salles, rangées par créneau pour être lues vite."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any

from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle, PreferenceEnseignant
from orchestration.grille import CRANEAUX_COUNT, JOUR_TO_INDEX, index_debut, index_fin
from orchestration.options import Options


def build_unavailability_map(
    indispos: list[Any],
    key_getter: Callable[[Any], str],
    label: str,
    jour_to_index: dict[Any, int],
) -> dict[tuple[str, int], list[bool]]:
    """
    Return a map (entity_code, day_index) -> boolean slots marking unavailable times.

    Une plage « de 14:00 à 16:00 » bloque [14:00, 16:00[ : un cours peut commencer à 16:00.
    """
    unavailability: dict[tuple[str, int], list[bool]] = {}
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


def has_overlap(slots: list[bool], start: int, end: int) -> bool:
    return any(slots[idx] for idx in range(start, end))


def _est_souhaitee(indispo: Any) -> bool:
    """Une plage « souhaitée » (nature FLEXIBLE) est évitée si possible, jamais imposée."""
    return str(getattr(indispo, "nature", "STRICT") or "STRICT").upper() == "FLEXIBLE"


class Indisponibilites:
    """
    Les indisponibilités d'une génération. Une contrainte désactivée ne bloque rien.

    - Les plages strictes bloquent : `enseignants` et `salles` ne gardent qu'elles, ce sont les
      seules que le diagnostic des cours non placés peut invoquer.
    - Les plages souhaitées (nature FLEXIBLE) ne bloquent jamais : un départ qui les touche est
      seulement pénalisé dans l'objectif.
    """

    def __init__(
        self,
        enseignants: Sequence[IndisponibiliteEnseignant],
        salles: Sequence[IndisponibiliteSalle],
        options: Options,
        preferences_enseignants: Sequence[PreferenceEnseignant] = (),
    ) -> None:
        self.enseignants = [i for i in enseignants if not _est_souhaitee(i)]
        self.salles = [i for i in salles if not _est_souhaitee(i)]
        souhaitees_enseignants = [i for i in enseignants if _est_souhaitee(i)]
        souhaitees_salles = [i for i in salles if _est_souhaitee(i)]
        self._salles_actives = options.constraint_indispo_rooms

        def par_enseignant(indispos: list[Any]) -> dict[tuple[str, int], list[bool]]:
            if not options.constraint_indispo_teachers:
                return {}
            return build_unavailability_map(
                indispos, lambda indispo: indispo.enseignant_code, "enseignant", JOUR_TO_INDEX
            )

        def par_salle(indispos: list[Any]) -> dict[tuple[str, int], list[bool]]:
            if not self._salles_actives:
                return {}
            return build_unavailability_map(
                indispos, lambda indispo: indispo.salle_numero, "salle", JOUR_TO_INDEX
            )

        self._par_enseignant = par_enseignant(self.enseignants)
        self._par_salle = par_salle(self.salles)
        self._souhaitees_par_enseignant = par_enseignant(souhaitees_enseignants)
        self._souhaitees_par_salle = par_salle(souhaitees_salles)
        self._preferees_par_enseignant = build_unavailability_map(
            list(preferences_enseignants),
            lambda p: p.enseignant_code,
            "préférence enseignant",
            JOUR_TO_INDEX,
        )

    def enseignant_bloque(
        self, teacher_codes: Sequence[str], id_jour: int, start_idx: int, end_idx: int
    ) -> bool:
        """Un des enseignants est-il indisponible sur [start_idx, end_idx[ ce jour-là ?"""
        for teacher_code in teacher_codes:
            slots = self._par_enseignant.get((teacher_code, id_jour))
            if slots and has_overlap(slots, start_idx, end_idx):
                return True
        return False

    def enseignant_evite(
        self, teacher_codes: Sequence[str], id_jour: int, start_idx: int, end_idx: int
    ) -> bool:
        """Un des enseignants a-t-il une plage souhaitée sur [start_idx, end_idx[ ce jour-là ?"""
        for teacher_code in teacher_codes:
            slots = self._souhaitees_par_enseignant.get((teacher_code, id_jour))
            if slots and has_overlap(slots, start_idx, end_idx):
                return True
        return False

    def creneaux_preferes_enseignant(
        self, teacher_codes: Sequence[str], id_jour: int, start_idx: int, end_idx: int
    ) -> int:
        """Nombre de créneaux de 30 min du cours situés dans une plage préférée des enseignants."""
        total = 0
        for teacher_code in teacher_codes:
            slots = self._preferees_par_enseignant.get((teacher_code, id_jour))
            if slots:
                total += sum(1 for idx in range(start_idx, end_idx) if slots[idx])
        return total

    def salle_evitee(self, numero: str, id_jour: int, start_idx: int, end_idx: int) -> bool:
        """La salle a-t-elle une plage souhaitée sur [start_idx, end_idx[ ce jour-là ?"""
        slots = self._souhaitees_par_salle.get((numero, id_jour))
        return bool(slots) and has_overlap(slots, start_idx, end_idx)

    def salle_indisponible(self, numero: str, id_jour: int, start_idx: int, end_idx: int) -> bool:
        if not self._salles_actives:
            return False
        salle_slots = self._par_salle.get((numero, id_jour))
        return bool(salle_slots) and has_overlap(salle_slots, start_idx, end_idx)
