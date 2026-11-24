import os

import psycopg
from psycopg.rows import dict_row

conn = psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row)
with conn.cursor() as cur:
    cur.execute("""
        SELECT te.id, te.course_type, te.slot_id, te.week_id, te.weekday, te.start_time, te.duration_minutes, te.created_at,
               r.name as room_name, t.title as teaching_title, g.name as group_name, p.name as promo_name
        FROM timetable_entries te
        JOIN timetable_entry_rooms ter ON ter.timetable_entry_id = te.id
        JOIN rooms r ON r.id = ter.room_id
        LEFT JOIN teachings t ON t.id = te.teaching_id
        LEFT JOIN "groups" g ON g.id = te.group_id
        LEFT JOIN promotions p ON p.id = te.promotion_id
        WHERE te.created_at >= '2026-10-14 10:23:00'
        ORDER BY te.id DESC
    """)
    rows = cur.fetchall()
    print(f"Trouvé {len(rows)} entrées générées récemment :")
    for s in rows:
        if (
            "amp" in s["room_name"].lower()
            or s["room_name"] == "AC"
            or s["room_name"] == "AmpB"
            or s["room_name"] == "AmpA"
        ):
            print(dict(s))
