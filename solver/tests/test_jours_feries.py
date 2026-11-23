"""
Tests de la contrainte stricte sur les jours fériés et chômés :
aucun cours ne peut être placé sur un jour marqué comme férié.
"""

from __future__ import annotations

import contextlib
import io
from typing import Any, Dict, List, Optional, Set

from generation import do_generation
from models.cours import Cours
from models.jours import Jour
from test_generation_baseline import SALLE, cours


def generer_avec_feries(
    liste: List[Cours],
    jours_feries: Optional[Set[int]] = None,
    **options: Any,
) -> Dict[str, Any]:
    with contextlib.redirect_stdout(io.StringIO()):
        return do_generation(
            liste,
            [SALLE],
            [],
            [],
            options or None,
            jours_feries=jours_feries,
        )


def test_aucun_cours_n_est_place_sur_un_jour_ferie() -> None:
    # 3 cours à placer dans la semaine
    c1 = cours(1)
    c2 = cours(2)
    c3 = cours(3)

    # Le lundi (0) est un jour férié
    resultat = generer_avec_feries([c1, c2, c3], jours_feries={0})

    events = resultat["events"]
    assert len(events) == 3

    # Aucun cours ne doit démarrer le lundi
    for event in events:
        assert event["dayIndex"] != 0, f"Le cours {event['id']} est placé le lundi (jour férié)"
        assert event["dayIndex"] in {1, 2, 3, 4}, "Le cours doit être placé entre mardi et vendredi"


def test_plusieurs_jours_feries_sont_strictement_respectes() -> None:
    c1 = cours(1)
    c2 = cours(2)

    # Lundi (0) et mardi (1) sont fériés
    resultat = generer_avec_feries([c1, c2], jours_feries={0, 1})

    events = resultat["events"]
    assert len(events) == 2

    for event in events:
        assert event["dayIndex"] not in {0, 1}
        assert event["dayIndex"] in {2, 3, 4}


def test_sans_jour_ferie_les_cours_peuvent_etre_places_le_lundi() -> None:
    c1 = cours(1)
    resultat = generer_avec_feries([c1], jours_feries=set())

    events = resultat["events"]
    assert len(events) == 1
    # Le lundi est permis quand il n'est pas férié
    event = events[0]
    assert event is not None
    assert 0 <= event["dayIndex"] <= 4
