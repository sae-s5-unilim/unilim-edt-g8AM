"""
Écriture du résultat dans l'emploi du temps.

Le test central est celui de l'isolation : générer l'emploi du temps d'une promotion ne doit
pas effacer celui des autres. L'ancienne génération supprimait toutes les lignes de la semaine,
toutes promotions confondues (défaut n° 2 du diagnostic).

Chaque test travaille dans une transaction annulée à la fin : la base reste intacte.
"""

from __future__ import annotations

from typing import Any

import pytest

from writer import write_timetable


def _fixture_year(conn: Any, tag: str) -> dict[str, int]:
    """Une année avec une semaine, deux promotions, un enseignement et une salle."""
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO years (name, periodicity, created_at, updated_at)"
            " VALUES (%s, 'semester', now(), now()) RETURNING id",
            (f"Test worker {tag}",),
        )
        year_id = cur.fetchone()["id"]

        cur.execute(
            "INSERT INTO weeks (year_id, name, number, created_at, updated_at)"
            " VALUES (%s, 'S01', 1, now(), now()) RETURNING id",
            (year_id,),
        )
        week_id = cur.fetchone()["id"]

        promotion_ids = []
        for name in ("BUT1 test", "BUT2 test"):
            cur.execute(
                "INSERT INTO promotions (year_id, name, created_at, updated_at)"
                " VALUES (%s, %s, now(), now()) RETURNING id",
                (year_id, f"{name} {tag}"),
            )
            promotion_ids.append(cur.fetchone()["id"])

        cur.execute(
            """
            INSERT INTO teachings (year_id, title, apogee_code, cm_hours_initial,
                                   td_hours_initial, tp_hours_initial, created_at, updated_at)
            VALUES (%s, 'Test', %s, 10, 10, 10, now(), now()) RETURNING id
            """,
            (year_id, f"T{tag[:9]}"),
        )
        teaching_id = cur.fetchone()["id"]

        cur.execute(
            "INSERT INTO rooms (name, seat_capacity, computer_capacity, exam_capacity,"
            " created_at, updated_at) VALUES (%s, 40, 0, 20, now(), now()) RETURNING id",
            (f"Salle worker {tag}",),
        )
        room_id = cur.fetchone()["id"]

    return {
        "yearId": year_id,
        "weekId": week_id,
        "promotionA": promotion_ids[0],
        "promotionB": promotion_ids[1],
        "teachingId": teaching_id,
        "roomId": room_id,
    }


def _slot(conn: Any, week_id: int, teaching_id: int, promotion_id: int) -> int:
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO slots (week_id, teaching_id, course_type, duration_minutes,
                               promotion_id, created_at, updated_at)
            VALUES (%s, %s, 'CM', 120, %s, now(), now()) RETURNING id
            """,
            (week_id, teaching_id, promotion_id),
        )
        return cur.fetchone()["id"]


def _entries(conn: Any, week_id: int, promotion_id: int) -> int:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT count(*) AS n FROM timetable_entries WHERE week_id = %s AND promotion_id = %s",
            (week_id, promotion_id),
        )
        return cur.fetchone()["n"]


def test_ecrit_les_cours_places(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])

    placed = write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [
            {
                "slotId": slot_id,
                "dayIndex": 0,
                "startTime": "08:00",
                "roomIds": [data["roomId"]],
                "teacherIds": [],
            }
        ],
        replace=True,
    )

    assert placed == 1
    with conn.cursor() as cur:
        cur.execute(
            "SELECT weekday, start_time, duration_minutes FROM timetable_entries"
            " WHERE slot_id = %s",
            (slot_id,),
        )
        entry = cur.fetchone()
    assert entry["weekday"] == "monday"
    assert str(entry["start_time"]).startswith("08:00")
    # La durée vient du créneau prévisionnel, pas du solveur.
    assert entry["duration_minutes"] == 120


def test_ne_touche_pas_a_l_emploi_du_temps_des_autres_promotions(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_a = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    slot_b = _slot(conn, data["weekId"], data["teachingId"], data["promotionB"])

    # La promotion B a déjà son emploi du temps.
    write_timetable(
        conn,
        data["weekId"],
        data["promotionB"],
        [{"slotId": slot_b, "dayIndex": 1, "startTime": "10:00", "roomIds": [], "teacherIds": []}],
        replace=True,
    )
    assert _entries(conn, data["weekId"], data["promotionB"]) == 1

    # On génère celui de la promotion A, en repartant de zéro.
    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [{"slotId": slot_a, "dayIndex": 0, "startTime": "08:00", "roomIds": [], "teacherIds": []}],
        replace=True,
    )

    assert _entries(conn, data["weekId"], data["promotionA"]) == 1
    assert _entries(conn, data["weekId"], data["promotionB"]) == 1


def test_refuse_d_ecrire_un_creneau_d_une_autre_promotion(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_b = _slot(conn, data["weekId"], data["teachingId"], data["promotionB"])

    # Le solveur renvoie un cours qui n'appartient pas à la promotion demandée : il est ignoré.
    placed = write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [{"slotId": slot_b, "dayIndex": 0, "startTime": "08:00", "roomIds": [], "teacherIds": []}],
        replace=True,
    )

    assert placed == 0
    assert _entries(conn, data["weekId"], data["promotionB"]) == 0


def test_replace_remet_a_plat_la_promotion_concernee(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    event = {
        "slotId": slot_id,
        "dayIndex": 0,
        "startTime": "08:00",
        "roomIds": [],
        "teacherIds": [],
    }

    write_timetable(conn, data["weekId"], data["promotionA"], [event], replace=True)
    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [{**event, "dayIndex": 2, "startTime": "14:00"}],
        replace=True,
    )

    # Un créneau prévisionnel donne un seul cours placé, à sa nouvelle position.
    assert _entries(conn, data["weekId"], data["promotionA"]) == 1
    with conn.cursor() as cur:
        cur.execute("SELECT weekday FROM timetable_entries WHERE slot_id = %s", (slot_id,))
        assert cur.fetchone()["weekday"] == "wednesday"


def test_sans_replace_les_cours_existants_restent(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    first = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    second = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])

    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [{"slotId": first, "dayIndex": 0, "startTime": "08:00", "roomIds": [], "teacherIds": []}],
        replace=True,
    )
    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [{"slotId": second, "dayIndex": 1, "startTime": "08:00", "roomIds": [], "teacherIds": []}],
        replace=False,
    )

    assert _entries(conn, data["weekId"], data["promotionA"]) == 2


def test_un_cours_non_place_n_est_pas_ecrit(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])

    placed = write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [{"slotId": slot_id, "dayIndex": None, "startTime": None, "roomIds": [], "teacherIds": []}],
        replace=True,
    )

    assert placed == 0
    assert _entries(conn, data["weekId"], data["promotionA"]) == 0


@pytest.mark.parametrize(
    ("day_index", "expected"), [(0, "monday"), (3, "thursday"), (5, "saturday")]
)
def test_les_jours_du_solveur_correspondent_a_ceux_de_la_base(
    conn: Any, tag: str, day_index: int, expected: str
) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])

    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [
            {
                "slotId": slot_id,
                "dayIndex": day_index,
                "startTime": "08:00",
                "roomIds": [],
                "teacherIds": [],
            }
        ],
        replace=True,
    )

    with conn.cursor() as cur:
        cur.execute("SELECT weekday FROM timetable_entries WHERE slot_id = %s", (slot_id,))
        assert cur.fetchone()["weekday"] == expected


def _entree(conn: Any, data: dict[str, int], slot_id: int, locked: bool) -> int:
    """Un cours posé le lundi à 08:00, pour 1 h 30 (le créneau prévisionnel en prévoit 2), avec sa salle."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO timetable_entries (week_id, slot_id, teaching_id, course_type, promotion_id,
                                           weekday, start_time, duration_minutes, is_locked,
                                           created_at, updated_at)
            VALUES (%s, %s, %s, 'CM', %s, 'monday', '08:00', 90, %s, now(), now()) RETURNING id
            """,
            (data["weekId"], slot_id, data["teachingId"], data["promotionA"], locked),
        )
        entry_id = cur.fetchone()["id"]
        cur.execute(
            "INSERT INTO timetable_entry_rooms (timetable_entry_id, room_id) VALUES (%s, %s)",
            (entry_id, data["roomId"]),
        )
    return entry_id


def test_replace_garde_les_cours_verrouilles_tels_quels(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_verrouille = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    slot_libre = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    verrouille_id = _entree(conn, data, slot_verrouille, locked=True)
    _entree(conn, data, slot_libre, locked=False)

    # Même si on lui envoie un autre emplacement, un cours verrouillé n'est pas réécrit.
    placed = write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [
            {
                "slotId": slot_verrouille,
                "dayIndex": 2,
                "startTime": "10:00",
                "roomIds": [],
                "teacherIds": [],
            },
            {
                "slotId": slot_libre,
                "dayIndex": 1,
                "startTime": "14:00",
                "roomIds": [],
                "teacherIds": [],
            },
        ],
        replace=True,
    )

    assert placed == 2
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, weekday, start_time, duration_minutes, is_locked FROM timetable_entries"
            " WHERE slot_id = %s",
            (slot_verrouille,),
        )
        entree = cur.fetchone()
        cur.execute(
            "SELECT room_id FROM timetable_entry_rooms WHERE timetable_entry_id = %s",
            (verrouille_id,),
        )
        salles = [row["room_id"] for row in cur.fetchall()]

    assert entree["id"] == verrouille_id
    assert (entree["weekday"], str(entree["start_time"])[:5], entree["duration_minutes"]) == (
        "monday",
        "08:00",
        90,
    )
    assert entree["is_locked"] is True
    assert salles == [data["roomId"]]


def _en_attente(conn: Any, slot_id: int) -> dict[str, Any]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, weekday, start_time, unplaced_reason FROM timetable_entries WHERE slot_id = %s",
            (slot_id,),
        )
        return cur.fetchone()


def _refus(slot_id: int, reason: str) -> dict[str, Any]:
    return {"slotId": slot_id, "teacherIds": [], "code": "GLOBAL_CONFLICT", "reason": reason}


def test_un_cours_refuse_est_enregistre_en_attente_avec_son_motif(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])

    placed = write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [],
        replace=True,
        unplaced=[_refus(slot_id, "12 (BUT1 G1) : Bloqué par TAILLE SALLES.")],
    )

    assert placed == 0
    entree = _en_attente(conn, slot_id)
    assert (entree["weekday"], entree["start_time"]) == (None, None)
    # Le préfixe technique est retiré : la carte de la zone d'attente montre déjà le cours.
    assert entree["unplaced_reason"] == "Bloqué par TAILLE SALLES."


def test_un_cours_deja_en_attente_ne_change_que_de_motif(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    for reason in ("1 (G1) : Premier motif.", "1 (G1) : Second motif."):
        write_timetable(
            conn,
            data["weekId"],
            data["promotionA"],
            [],
            replace=False,
            unplaced=[_refus(slot_id, reason)],
        )

    assert _entries(conn, data["weekId"], data["promotionA"]) == 1
    assert _en_attente(conn, slot_id)["unplaced_reason"] == "Second motif."


def test_un_cours_place_perd_son_motif_de_refus(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [],
        replace=False,
        unplaced=[_refus(slot_id, "Motif.")],
    )

    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [{"slotId": slot_id, "dayIndex": 1, "startTime": "10:00", "roomIds": [], "teacherIds": []}],
        replace=False,
    )

    entree = _en_attente(conn, slot_id)
    assert entree["weekday"] == "tuesday"
    assert entree["unplaced_reason"] is None


def test_un_cours_refuse_d_une_autre_promotion_n_est_pas_ecrit(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionB"])

    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [],
        replace=True,
        unplaced=[_refus(slot_id, "Motif.")],
    )

    assert _entries(conn, data["weekId"], data["promotionB"]) == 0


def test_completer_ne_reecrit_pas_un_cours_deja_place(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    entry_id = _entree(conn, data, slot_id, locked=False)

    # Le solveur rend le cours resté en place, avec les salles et la durée du prévisionnel.
    placed = write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [
            {
                "slotId": slot_id,
                "dayIndex": 0,
                "startTime": "08:00",
                "roomIds": [],
                "teacherIds": [],
                "isFixed": True,
            }
        ],
        replace=False,
    )

    assert placed == 1
    with conn.cursor() as cur:
        cur.execute("SELECT duration_minutes FROM timetable_entries WHERE id = %s", (entry_id,))
        duree = cur.fetchone()["duration_minutes"]
        cur.execute(
            "SELECT room_id FROM timetable_entry_rooms WHERE timetable_entry_id = %s", (entry_id,)
        )
        salles = [row["room_id"] for row in cur.fetchall()]

    assert duree == 90
    assert salles == [data["roomId"]]


def test_un_cours_place_en_autonomie_est_enregistre_comme_tel(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])

    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [
            {
                "slotId": slot_id,
                "dayIndex": 0,
                "startTime": "08:00",
                "roomIds": [data["roomId"]],
                "teacherIds": [],
                "isAutonomous": True,
            }
        ],
        replace=True,
    )

    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, is_autonomous FROM timetable_entries WHERE slot_id = %s", (slot_id,)
        )
        entree = cur.fetchone()
        cur.execute(
            "SELECT count(*) AS n FROM timetable_entry_teachers WHERE timetable_entry_id = %s",
            (entree["id"],),
        )
        enseignants = cur.fetchone()["n"]

    assert entree["is_autonomous"] is True
    assert enseignants == 0


def _evaluation(conn: Any, slot_id: int, compris: bool, minutes: int | None) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE slots SET is_evaluation = true, is_extra_time_included = %s,"
            " extra_time_minutes = %s WHERE id = %s",
            (compris, minutes, slot_id),
        )


def _tiers_temps(conn: Any, slot_id: int) -> tuple[bool, int | None]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT is_extra_time_included, extra_time_minutes FROM timetable_entries"
            " WHERE slot_id = %s",
            (slot_id,),
        )
        ligne = cur.fetchone()
    return ligne["is_extra_time_included"], ligne["extra_time_minutes"]


def test_un_cours_place_garde_le_tiers_temps_de_son_creneau(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    _evaluation(conn, slot_id, compris=False, minutes=20)

    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [
            {
                "slotId": slot_id,
                "dayIndex": 0,
                "startTime": "08:00",
                "roomIds": [data["roomId"]],
                "teacherIds": [],
            }
        ],
        replace=True,
    )

    assert _tiers_temps(conn, slot_id) == (False, 20)


def test_un_cours_refuse_garde_le_tiers_temps_de_son_creneau(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    _evaluation(conn, slot_id, compris=False, minutes=None)

    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        [],
        replace=True,
        unplaced=[_refus(slot_id, "Bloqué par TAILLE SALLES.")],
    )

    assert _tiers_temps(conn, slot_id) == (False, None)
