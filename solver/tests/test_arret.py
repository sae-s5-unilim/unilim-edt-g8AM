"""Arrêt d'une résolution en cours (annulation d'une génération)."""

from __future__ import annotations

import time

from ortools.sat.python import cp_model

from orchestration.arret import surveiller_arret


class _SolveurTemoin:
    """Compte les demandes d'arrêt : le vrai solveur n'expose pas s'il en a reçu une."""

    def __init__(self) -> None:
        self.arrets = 0

    def stop_search(self) -> None:
        self.arrets += 1


def test_le_solveur_est_arrete_quand_l_arret_est_demande() -> None:
    solveur = _SolveurTemoin()

    with surveiller_arret(solveur, lambda: True, periode=0.01):
        time.sleep(0.1)

    assert solveur.arrets >= 1


def test_le_solveur_continue_tant_que_personne_ne_demande_l_arret() -> None:
    solveur = _SolveurTemoin()

    with surveiller_arret(solveur, lambda: False, periode=0.01):
        time.sleep(0.05)

    assert solveur.arrets == 0


def test_une_question_qui_echoue_n_arrete_pas_le_calcul() -> None:
    solveur = _SolveurTemoin()

    def base_injoignable() -> bool:
        raise RuntimeError("base injoignable")

    with surveiller_arret(solveur, base_injoignable, periode=0.01):
        time.sleep(0.05)

    assert solveur.arrets == 0


def test_une_resolution_longue_s_arrete_bien_avant_sa_limite_de_temps() -> None:
    # Un problème de pigeonnier (12 pigeons, 11 cases) : CP-SAT met très longtemps à prouver qu'il
    # est impossible. Arrêté, il doit rendre la main en quelques secondes, pas à sa limite de 60 s.
    modele = cp_model.CpModel()
    pigeons, cases = 40, 39
    x = [[modele.new_bool_var(f"x{p}_{c}") for c in range(cases)] for p in range(pigeons)]
    for p in range(pigeons):
        modele.add_bool_or(x[p])
    for c in range(cases):
        for a in range(pigeons):
            for b in range(a + 1, pigeons):
                modele.add_bool_or([x[a][c].Not(), x[b][c].Not()])
    solveur = cp_model.CpSolver()
    solveur.parameters.max_time_in_seconds = 60.0
    solveur.parameters.symmetry_level = 0

    debut = time.monotonic()
    with surveiller_arret(solveur, lambda: True, periode=0.2):
        statut = solveur.solve(modele)

    assert time.monotonic() - debut < 20
    assert statut == cp_model.UNKNOWN
