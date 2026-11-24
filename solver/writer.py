"""
Écriture du résultat d'une génération dans l'emploi du temps.

Deux garde-fous par rapport à l'ancien fonctionnement :

- tout se joue dans une seule transaction : soit la semaine est remplacée, soit rien ne bouge ;
- seuls les cours de la promotion demandée sont touchés. L'ancienne génération supprimait
  toutes les lignes de la semaine, toutes promotions confondues, avant d'insérer (défaut n° 2
  du diagnostic) : générer l'emploi du temps d'une promotion effaçait celui des autres.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from psycopg import Connection

INDEX_TO_WEEKDAY: Dict[int, str] = {
    0: "monday",
    1: "tuesday",
    2: "wednesday",
    3: "thursday",
    4: "friday",
    5: "saturday",
}


def _slots_by_id(conn: Connection, slot_ids: List[int]) -> Dict[int, Dict[str, Any]]:
    """Le créneau prévisionnel reste la source de vérité : public, durée, type, indicateurs."""
    if not slot_ids:
        return {}
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT s.id,
                   s.teaching_id,
                   s.course_type,
                   s.duration_minutes,
                   s.is_neutralized,
                   s.is_evaluation,
                   s.is_autonomous,
                   s.is_replaced,
                   s.group_id,
                   s.subgroup_id,
                   COALESCE(s.promotion_id, g.promotion_id, pg.promotion_id) AS promotion_id,
                   COALESCE(te.is_locked, false) AS is_locked
              FROM slots s
         LEFT JOIN groups g ON g.id = s.group_id
         LEFT JOIN subgroups sg ON sg.id = s.subgroup_id
         LEFT JOIN groups pg ON pg.id = sg.group_id
         LEFT JOIN timetable_entries te ON te.slot_id = s.id
             WHERE s.id = ANY(%s)
            """,
            (slot_ids,),
        )
        return {row["id"]: row for row in cur.fetchall()}


def write_timetable(
    conn: Connection,
    week_id: int,
    promotion_id: int,
    events: List[Dict[str, Any]],
    replace: bool,
    unplaced: Optional[List[Dict[str, Any]]] = None,
) -> int:
    """
    Enregistre les cours placés et renvoie leur nombre.

    `replace` : l'emploi du temps de la promotion pour cette semaine est remis à plat avant
    d'écrire, sauf les cours verrouillés. Sinon, les cours déjà placés sont conservés et seuls
    les nouveaux s'ajoutent.

    Un cours verrouillé est déjà en base tel que l'utilisateur l'a figé : il compte parmi les
    cours placés, mais il n'est jamais réécrit.

    `unplaced` : les cours que la génération n'a pas pu placer, avec leur motif. Ils sont
    enregistrés en attente (sans jour ni heure) pour ne pas être perdus de vue.
    Un cours resté en place (verrouillé, ou déjà placé quand on complète l'existant) est déjà en
    base tel que l'utilisateur l'a laissé : il compte parmi les cours placés, mais il n'est jamais
    réécrit, pour ne pas écraser sa durée, ses salles ou ses enseignants.
    """
    unplaced = unplaced or []
    slot_ids = [
        item["slotId"] for item in [*events, *unplaced] if item.get("slotId") is not None
    ]
    slots = _slots_by_id(conn, slot_ids)

    with conn.cursor() as cur:
        if replace:
            cur.execute(
                # Un cours reporté (la référence) et sa copie ne sont pas à régénérer : on les garde
                "DELETE FROM timetable_entries"
                " WHERE week_id = %s AND promotion_id = %s AND NOT is_locked"
                " AND postponed_to_id IS NULL"
                " AND id NOT IN (SELECT postponed_to_id FROM timetable_entries"
                " WHERE postponed_to_id IS NOT NULL)",
                (week_id, promotion_id),
            )

        written = 0
        seen_slot_ids: set[int] = set()
        for event in events:
            slot = slots.get(event.get("slotId"))
            if slot is None:
                # Le solveur a renvoyé un cours qui n'existe plus : rien à écrire.
                continue
            if slot["promotion_id"] != promotion_id:
                # Filet de sécurité : ne jamais écrire en dehors de la promotion demandée.
                continue
            if event.get("isFixed") or slot["is_locked"]:
                seen_slot_ids.add(slot["id"])
                written += 1
                continue

            weekday = INDEX_TO_WEEKDAY.get(event.get("dayIndex"))
            start_time = event.get("startTime")
            if weekday is None or not start_time:
                continue

            course_type = event.get("type") or slot["course_type"]
            if event.get("subgroupId") is not None:
                group_id = None
                subgroup_id = event["subgroupId"]
            elif event.get("groupId") is not None:
                group_id = event["groupId"]
                subgroup_id = None
            else:
                group_id = slot["group_id"]
                subgroup_id = slot["subgroup_id"]

            is_autonomous = slot["is_autonomous"] or bool(event.get("isAutonomous"))

            if slot["id"] not in seen_slot_ids:
                seen_slot_ids.add(slot["id"])
                cur.execute(
                    """
                    INSERT INTO timetable_entries (
                        week_id, slot_id, teaching_id, course_type, promotion_id, group_id,
                        subgroup_id, weekday, start_time, duration_minutes,
                        is_neutralized, is_evaluation, is_autonomous, is_replaced, created_at, updated_at
                    ) VALUES (
                        %s, %s, %s, %s::course_type, %s, %s, %s, %s::weekday, %s::time, %s, %s, %s, %s, %s,
                        now(), now()
                    )
                    ON CONFLICT (slot_id) DO UPDATE SET
                        course_type = EXCLUDED.course_type,
                        group_id = EXCLUDED.group_id,
                        subgroup_id = EXCLUDED.subgroup_id,
                        weekday = EXCLUDED.weekday,
                        start_time = EXCLUDED.start_time,
                        duration_minutes = EXCLUDED.duration_minutes,
                        is_autonomous = EXCLUDED.is_autonomous,
                        unplaced_reason = NULL,
                        updated_at = now()
                    RETURNING id
                    """,
                    (
                        week_id,
                        slot["id"],
                        slot["teaching_id"],
                        course_type,
                        promotion_id,
                        group_id,
                        subgroup_id,
                        weekday,
                        start_time,
                        slot["duration_minutes"],
                        slot["is_neutralized"],
                        slot["is_evaluation"],
                        is_autonomous,
                        slot["is_replaced"],
                    ),
                )
            else:
                # Partie supplémentaire d'un TD en autonomie scindé en plusieurs TP
                cur.execute(
                    """
                    INSERT INTO timetable_entries (
                        week_id, slot_id, teaching_id, course_type, promotion_id, group_id,
                        subgroup_id, weekday, start_time, duration_minutes,
                        is_neutralized, is_evaluation, is_autonomous, is_replaced, created_at, updated_at
                    ) VALUES (
                        %s, NULL, %s, %s::course_type, %s, %s, %s, %s::weekday, %s::time, %s, %s, %s, %s, %s,
                        now(), now()
                    )
                    RETURNING id
                    """,
                    (
                        week_id,
                        slot["teaching_id"],
                        course_type,
                        promotion_id,
                        group_id,
                        subgroup_id,
                        weekday,
                        start_time,
                        slot["duration_minutes"],
                        slot["is_neutralized"],
                        slot["is_evaluation"],
                        is_autonomous,
                        slot["is_replaced"],
                    ),
                )
            entry_id = cur.fetchone()["id"]

            cur.execute("DELETE FROM timetable_entry_rooms WHERE timetable_entry_id = %s", (entry_id,))
            for room_id in event.get("roomIds") or []:
                cur.execute(
                    "INSERT INTO timetable_entry_rooms (timetable_entry_id, room_id)"
                    " VALUES (%s, %s) ON CONFLICT DO NOTHING",
                    (entry_id, room_id),
                )

            cur.execute(
                "DELETE FROM timetable_entry_teachers WHERE timetable_entry_id = %s", (entry_id,)
            )
            for teacher_id in event.get("teacherIds") or []:
                cur.execute(
                    "INSERT INTO timetable_entry_teachers (timetable_entry_id, teacher_id)"
                    " VALUES (%s, %s) ON CONFLICT DO NOTHING",
                    (entry_id, teacher_id),
                )

            written += 1

        for item in unplaced:
            slot = slots.get(item.get("slotId"))
            if slot is None or slot["promotion_id"] != promotion_id:
                continue
            _mettre_en_attente(cur, week_id, slot, item)

    return written


def _mettre_en_attente(cur: Any, week_id: int, slot: Dict[str, Any], item: Dict[str, Any]) -> None:
    """
    Enregistre un cours non placé dans la zone d'attente, avec le motif du refus.

    S'il y est déjà, seul son motif change : ses enseignants ont pu être retouchés à la main.
    Un cours posé dans la grille n'est jamais remis en attente ici.
    """
    motif = _motif_lisible(item.get("reason") or item.get("code") or "")
    cur.execute("SELECT id, weekday FROM timetable_entries WHERE slot_id = %s", (slot["id"],))
    existant = cur.fetchone()
    if existant is not None:
        if existant["weekday"] is None:
            cur.execute(
                "UPDATE timetable_entries SET unplaced_reason = %s, updated_at = now()"
                " WHERE id = %s",
                (motif, existant["id"]),
            )
        return

    cur.execute(
        """
        INSERT INTO timetable_entries (
            week_id, slot_id, teaching_id, course_type, promotion_id, group_id, subgroup_id,
            duration_minutes, is_neutralized, is_evaluation, is_autonomous, is_replaced,
            unplaced_reason, created_at, updated_at
        ) VALUES (%s, %s, %s, %s::course_type, %s, %s, %s, %s, %s, %s, %s, %s, %s, now(), now())
        RETURNING id
        """,
        (
            week_id,
            slot["id"],
            slot["teaching_id"],
            slot["course_type"],
            slot["promotion_id"],
            slot["group_id"],
            slot["subgroup_id"],
            slot["duration_minutes"],
            slot["is_neutralized"],
            slot["is_evaluation"],
            slot["is_autonomous"],
            slot["is_replaced"],
            motif,
        ),
    )
    entry_id = cur.fetchone()["id"]
    for teacher_id in item.get("teacherIds") or []:
        cur.execute(
            "INSERT INTO timetable_entry_teachers (timetable_entry_id, teacher_id)"
            " VALUES (%s, %s) ON CONFLICT DO NOTHING",
            (entry_id, teacher_id),
        )


def _motif_lisible(reason: str) -> str:
    """
    Le solveur préfixe ses motifs par le cours concerné (« 12 (BUT1 G1) : … ») ; dans la zone
    d'attente, la carte affiche déjà le cours : seul le motif est gardé.
    """
    return reason.split(" : ", 1)[-1].strip()
