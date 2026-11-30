"""
Annulation d'une génération, côté base : savoir si elle est annulée, empêcher d'écrire le résultat
d'une demande annulée, et garder de quoi remettre l'emploi du temps comme avant.

La restauration elle-même est faite par l'API (annulation d'un lancement) à partir de la copie
écrite ici dans `generations.snapshot`.
"""

from __future__ import annotations

import json
from typing import Any

from psycopg import Connection

# Les cours que l'écriture d'une génération peut supprimer ou modifier : ni verrouillés, ni reportés
# (la référence), ni copies d'un report. Aucune autre ligne ne pointe vers eux, on peut donc les
# supprimer puis les recréer tels quels pour les restaurer.
_REMPLACABLES = (
    " week_id = %s AND promotion_id = %s AND NOT is_locked"
    " AND postponed_to_id IS NULL"
    " AND id NOT IN (SELECT postponed_to_id FROM timetable_entries"
    " WHERE postponed_to_id IS NOT NULL)"
)


def is_cancelled(conn: Connection, generation_id: int) -> bool:
    with conn.cursor() as cur:
        cur.execute("SELECT status FROM generations WHERE id = %s", (generation_id,))
        row = cur.fetchone()
    return row is not None and row["status"] == "cancelled"


def lock_if_running(cur: Any, generation_id: int) -> bool:
    """
    Verrouille la demande jusqu'à la fin de la transaction et dit si elle est toujours « en cours ».
    Une annulation simultanée attend alors la fin de l'écriture, puis voit la copie à restaurer ;
    une annulation arrivée avant fait renoncer à écrire.
    """
    cur.execute("SELECT status FROM generations WHERE id = %s FOR UPDATE", (generation_id,))
    row = cur.fetchone()
    return row is not None and row["status"] == "running"


def entry_ids(cur: Any, week_id: int, promotion_id: int) -> set[int]:
    cur.execute(
        "SELECT id FROM timetable_entries WHERE week_id = %s AND promotion_id = %s",
        (week_id, promotion_id),
    )
    return {row["id"] for row in cur.fetchall()}


def take_snapshot(cur: Any, week_id: int, promotion_id: int) -> dict[str, list[Any]]:
    """Les cours remplaçables de la promotion, avec leurs salles et leurs enseignants."""
    cur.execute(
        "SELECT to_jsonb(timetable_entries) AS entry FROM timetable_entries WHERE" + _REMPLACABLES,
        (week_id, promotion_id),
    )
    entries = [row["entry"] for row in cur.fetchall()]
    ids = [entry["id"] for entry in entries]

    cur.execute(
        "SELECT to_jsonb(l) AS link FROM timetable_entry_rooms l"
        " WHERE timetable_entry_id = ANY(%s)",
        (ids,),
    )
    rooms = [row["link"] for row in cur.fetchall()]
    cur.execute(
        "SELECT to_jsonb(l) AS link FROM timetable_entry_teachers l"
        " WHERE timetable_entry_id = ANY(%s)",
        (ids,),
    )
    teachers = [row["link"] for row in cur.fetchall()]
    return {"entries": entries, "rooms": rooms, "teachers": teachers}


def store_snapshot(
    cur: Any, generation_id: int, snapshot: dict[str, list[Any]], created_ids: set[int]
) -> None:
    cur.execute(
        "UPDATE generations SET snapshot = %s::jsonb WHERE id = %s",
        (json.dumps({**snapshot, "createdIds": sorted(created_ids)}), generation_id),
    )
