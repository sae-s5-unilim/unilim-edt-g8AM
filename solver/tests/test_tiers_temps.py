"""
Une évaluation dont le tiers temps s'ajoute à la durée occupe son public, ses enseignants et ses
salles jusqu'à la fin du tiers temps, arrondie au créneau de 30 minutes supérieur, comme le
placement à la main (`dureeReservee` de `packages/shared/src/tiersTemps.ts`).
"""

from __future__ import annotations

from typing import Any

import pytest
from test_writer import _fixture_year, _slot

from models.tiers_temps import duree_reservee_minutes, duree_reservee_sql
from repository import load_courses

CAS = [
    # durée, évaluation, tiers temps compris, tiers temps saisi -> durée réservée
    (90, False, False, None, 90),
    (90, True, True, None, 90),
    (90, True, False, None, 120),
    (60, True, False, None, 90),
    (120, True, False, None, 180),
    (60, True, False, 20, 90),
    (60, True, False, 30, 90),
    (60, True, False, 31, 120),
]


@pytest.mark.parametrize(("duree", "evaluation", "compris", "saisi", "attendu"), CAS)
def test_duree_reservee(
    duree: int, evaluation: bool, compris: bool, saisi: int | None, attendu: int
) -> None:
    assert duree_reservee_minutes(duree, evaluation, compris, saisi) == attendu


@pytest.mark.parametrize(("duree", "evaluation", "compris", "saisi", "attendu"), CAS)
def test_la_regle_sql_donne_la_meme_duree(
    conn: Any, duree: int, evaluation: bool, compris: bool, saisi: int | None, attendu: int
) -> None:
    with conn.cursor() as cur:
        cur.execute(
            f"""
            SELECT {duree_reservee_sql("te")} AS reservee
              FROM (VALUES (%s::int, %s::bool, %s::bool, %s::int))
                AS te(duration_minutes, is_evaluation, is_extra_time_included, extra_time_minutes)
            """,
            (duree, evaluation, compris, saisi),
        )
        assert cur.fetchone()["reservee"] == attendu


def test_une_evaluation_avec_tiers_temps_ajoute_occupe_sa_duree_reservee(
    conn: Any, tag: str
) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE slots SET is_evaluation = true, is_extra_time_included = false WHERE id = %s",
            (slot_id,),
        )

    [cours] = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=False)

    # 2 h + 40 min de tiers temps = 2 h 40, arrondi à 3 h ; les heures comptées restent 2 h.
    assert cours.duree == 3.0
    assert cours.duree_comptee == 2.0


def test_une_evaluation_au_tiers_temps_compris_garde_sa_duree(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE slots SET is_evaluation = true, is_extra_time_included = true WHERE id = %s",
            (slot_id,),
        )

    [cours] = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=False)

    assert (cours.duree, cours.duree_comptee) == (2.0, 2.0)
