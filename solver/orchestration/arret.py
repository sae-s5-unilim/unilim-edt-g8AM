"""
Arrêt d'une résolution en cours : CP-SAT calcule d'un seul bloc (jusqu'à 90 s), un fil de
surveillance demande donc régulièrement s'il faut s'arrêter, et le lui dit.
"""

from __future__ import annotations

import contextlib
import threading
from collections.abc import Callable, Iterator

from ortools.sat.python import cp_model

# Délai entre deux questions « faut-il s'arrêter ? » pendant la résolution
PERIODE_SECONDES = 1.0


@contextlib.contextmanager
def surveiller_arret(
    solver: cp_model.CpSolver,
    arret_demande: Callable[[], bool] | None,
    periode: float = PERIODE_SECONDES,
) -> Iterator[None]:
    """
    Le temps du bloc `with`, interroge `arret_demande` et arrête `solver` dès qu'il répond vrai.
    Sans `arret_demande`, ne fait rien. Une question qui échoue (base momentanément injoignable)
    n'arrête pas le calcul : elle est reposée au tour suivant.
    """
    if arret_demande is None:
        yield
        return

    termine = threading.Event()

    def surveiller() -> None:
        while not termine.wait(periode):
            try:
                if arret_demande():
                    # Répété à chaque tour : un arrêt demandé avant que la recherche n'ait
                    # commencé serait sinon ignoré par le solveur.
                    solver.stop_search()
            except Exception as erreur:  # la surveillance ne doit pas faire échouer le calcul
                print(f"Surveillance de l'annulation impossible : {erreur}")

    fil = threading.Thread(target=surveiller, daemon=True)
    fil.start()
    try:
        yield
    finally:
        termine.set()
        fil.join()
