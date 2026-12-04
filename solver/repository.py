"""
Lecture des données nécessaires à une génération, directement dans PostgreSQL.

Remplace `data/api.py` de l'ancien solveur, qui rappelait l'application par HTTP (routes
`/api/internal/*`, ouvertes sans authentification) pour relire ce qui se trouvait déjà en base.

Le vocabulaire des modèles reste celui du solveur (Cours, Groupe, Salle...), pour que
`generation.py` fonctionne sans modification.
"""

from __future__ import annotations

import datetime
from collections.abc import Sequence
from typing import Any

from psycopg import Connection

from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle, PreferenceEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from models.tiers_temps import duree_reservee_minutes, duree_reservee_sql
from planning.regularite import CreneauxPrecedents
from planning.verrouillage import reste_en_place
from writer import GARDE_EN_REPARTANT_DE_ZERO

# Fin d'un cours placé d'une autre promotion : il occupe aussi son tiers temps.
DUREE_RESERVEE_TE = duree_reservee_sql("te")

# L'ordre des jours du solveur ; la base les nomme en toutes lettres.
WEEKDAY_TO_INDEX: dict[str, int] = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
}
INDEX_TO_JOUR: dict[int, Jour] = {
    0: Jour.LUNDI,
    1: Jour.MARDI,
    2: Jour.MERCREDI,
    3: Jour.JEUDI,
    4: Jour.VENDREDI,
    5: Jour.SAMEDI,
}

# Amplitude d'une journée, utilisée pour déduire les indisponibilités d'une plage saisie
# comme « disponible » : ce qui n'est pas déclaré disponible ne l'est pas.
DAY_START = "08:00"
DAY_END = "19:30"


def _enseignant(row: dict[str, Any]) -> Enseignant:
    """Un enseignant lu en base, avec les limites de sa catégorie de personnel s'il en a une."""
    veut_meme_salle = bool(row.get("wants_same_room", False))
    if row["category_name"] is None:
        return Enseignant(
            row["id"],
            row["acronym"],
            row["first_name"],
            row["last_name"],
            veut_meme_salle=veut_meme_salle,
        )
    return Enseignant(
        row["id"],
        row["acronym"],
        row["first_name"],
        row["last_name"],
        categorie=row["category_name"],
        veut_meme_salle=veut_meme_salle,
        plafond_semaine=row["weekly_max_hours"] * 60,
        plafond_jour=row["daily_max_hours"] * 60,
        max_consecutifs=row["max_consecutive_courses"],
        regrouper_jours=row["group_days"],
    )


def _hhmm(value: Any) -> str:
    """Colonne `time` -> « HH:MM »."""
    return str(value)[:5]


# Colonne de `teachings` qui donne le nombre de salles, selon le type du créneau.
ROOMS_COUNT_COLUMN: dict[str, str] = {
    "CM": "cm_rooms_count",
    "TD": "td_rooms_count",
    "TP": "tp_rooms_count",
    "SAE": "sae_rooms_count",
}


def _rooms_count(row: dict[str, Any]) -> int:
    """Nombre de salles voulu pour ce créneau (jumelage) ; 1 si absent ou incohérent."""
    column = ROOMS_COUNT_COLUMN.get(row["course_type"])
    value = row.get(column) if column else None
    return value if isinstance(value, int) and value >= 1 else 1


# Colonne de `teachings` qui indique si des ordinateurs sont requis, selon le type du créneau.
REQUIRES_COMPUTERS_COLUMN: dict[str, str] = {
    "CM": "cm_requires_computers",
    "TD": "td_requires_computers",
    "TP": "tp_requires_computers",
}


def _requires_computers(row: dict[str, Any]) -> bool:
    """Indique si le créneau requiert des ordinateurs en salle ; par défaut True pour les TP."""
    course_type = row.get("course_type")
    column = REQUIRES_COMPUTERS_COLUMN.get(course_type) if course_type else None
    if column and column in row and row[column] is not None:
        return bool(row[column])
    return course_type == "TP"


def load_rooms(conn: Connection) -> list[Salle]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, name, seat_capacity, computer_capacity, exam_capacity"
            " FROM rooms ORDER BY name"
        )
        return [
            Salle(
                row["id"],
                row["name"],
                row["seat_capacity"],
                row["computer_capacity"],
                row["exam_capacity"],
            )
            for row in cur.fetchall()
        ]


def load_promotion_tree(conn: Connection, promotion_id: int) -> dict[tuple[str, int], Groupe]:
    """
    Construit l'arbre promotion -> groupes -> sous-groupes, indexé par (type, identifiant).

    Les effectifs ne sont saisis que sur les sous-groupes : ceux d'un groupe et d'une promotion
    s'en déduisent. Les noms sont préfixés par leur parent (« BUT1 G1A ») parce que le solveur
    identifie un groupe par son nom, et que deux promotions peuvent nommer un groupe pareil.
    """
    with conn.cursor() as cur:
        cur.execute("SELECT id, name FROM promotions WHERE id = %s", (promotion_id,))
        promotion_row = cur.fetchone()
        if promotion_row is None:
            raise LookupError(f"Promotion {promotion_id} introuvable.")

        cur.execute(
            "SELECT id, name FROM groups WHERE promotion_id = %s AND NOT archived ORDER BY name",
            (promotion_id,),
        )
        group_rows = cur.fetchall()

        cur.execute(
            "SELECT sg.id, sg.group_id, sg.name, sg.students_count"
            " FROM subgroups sg JOIN groups g ON g.id = sg.group_id"
            " WHERE g.promotion_id = %s AND NOT g.archived AND NOT sg.archived ORDER BY sg.name",
            (promotion_id,),
        )
        subgroup_rows = cur.fetchall()

    index: dict[tuple[str, int], Groupe] = {}
    groups: list[Groupe] = []

    for group_row in group_rows:
        group_name = f"{promotion_row['name']} {group_row['name']}"
        subgroups: list[Groupe] = []
        for subgroup_row in subgroup_rows:
            if subgroup_row["group_id"] != group_row["id"]:
                continue
            subgroup = Groupe(
                subgroup_row["id"],
                f"{promotion_row['name']} {subgroup_row['name']}",
                subgroup_row["students_count"],
                [],
                TypeGroupe.SOUS_GROUPE,
                promotion_id=promotion_id,
                group_id=group_row["id"],
            )
            subgroups.append(subgroup)
            index[(TypeGroupe.SOUS_GROUPE, subgroup.id)] = subgroup

        group = Groupe(
            group_row["id"],
            group_name,
            sum(subgroup.effectif for subgroup in subgroups),
            subgroups,
            TypeGroupe.GROUPE,
            promotion_id=promotion_id,
        )
        groups.append(group)
        index[(TypeGroupe.GROUPE, group.id)] = group

    promotion = Groupe(
        promotion_id,
        promotion_row["name"],
        sum(group.effectif for group in groups),
        groups,
        TypeGroupe.PROMOTION,
        promotion_id=promotion_id,
    )
    index[(TypeGroupe.PROMOTION, promotion_id)] = promotion
    return index


def load_courses(
    conn: Connection,
    week_id: int,
    promotion_id: int,
    keep_placed: bool,
) -> list[Cours]:
    """
    Créneaux prévisionnels de la semaine qui concernent cette promotion, directement ou par
    l'un de ses groupes ou sous-groupes.

    Les cours qui restent en place (voir `planning.verrouillage`) sont fixés par le solveur au
    lieu d'être déplacés : un cours verrouillé reste toujours en place, et `keep_placed` y ajoute
    les autres cours déjà placés. Un cours qui reste en place garde son jour, son heure, sa durée,
    ses salles et ses enseignants réels, tels qu'ils sont dans l'emploi du temps.

    Un TD découpé en TP (`timetable_entries.split_from_slot_id`) n'est pas recréé tant que ses TP
    restent : en complétant, ou en repartant de zéro quand l'un d'eux est verrouillé (voir
    `writer.GARDE_EN_REPARTANT_DE_ZERO`). Ses TP posés occupent alors leur place, ceux en attente
    y restent. Sinon, ses TP sont effacés à l'écriture et le TD est placé de nouveau.

    Les cours posés sans créneau prévisionnel (TP d'un découpage autres que le premier, ajout à la
    main, copie, report) qui restent après l'écriture occupent aussi leur place
    (`_cours_sans_creneau`).
    """
    groups = load_promotion_tree(conn, promotion_id)

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT s.id,
                   s.course_type,
                   s.duration_minutes,
                   s.promotion_id,
                   s.group_id,
                   s.subgroup_id,
                   s.is_autonomous,
                   s.is_evaluation,
                   s.is_extra_time_included,
                   s.extra_time_minutes,
                   t.id   AS teaching_id,
                   t.allows_autonomy,
                   t.apogee_code,
                   t.title,
                   t.cm_rooms_count,
                   t.td_rooms_count,
                   t.tp_rooms_count,
                   t.sae_rooms_count,
                   t.cm_requires_computers,
                   t.td_requires_computers,
                   t.tp_requires_computers,
                   te.weekday,
                   te.start_time,
                   te.id               AS entry_id,
                   te.is_locked,
                   te.duration_minutes AS entry_duration_minutes,
                   te.is_evaluation    AS entry_is_evaluation,
                   te.is_extra_time_included AS entry_is_extra_time_included,
                   te.extra_time_minutes AS entry_extra_time_minutes,
                   te.course_type      AS entry_course_type,
                   te.group_id         AS entry_group_id,
                   te.subgroup_id      AS entry_subgroup_id
              FROM slots s
              JOIN teachings t ON t.id = s.teaching_id
         LEFT JOIN groups g ON g.id = s.group_id
         LEFT JOIN subgroups sg ON sg.id = s.subgroup_id
         LEFT JOIN groups pg ON pg.id = sg.group_id
         LEFT JOIN timetable_entries te ON te.slot_id = s.id
             WHERE s.week_id = %s
               AND te.postponed_to_id IS NULL
               AND COALESCE(s.promotion_id, g.promotion_id, pg.promotion_id) = %s
             ORDER BY s.id
            """,
            (week_id, promotion_id),
        )
        slot_rows = cur.fetchall()

        slot_ids = [row["id"] for row in slot_rows]
        teaching_ids = list({row["teaching_id"] for row in slot_rows})

        # Créneaux dont le TD a été découpé en TP -> l'un de ces TP est-il verrouillé ?
        split_locked: dict[int, bool] = {}
        if slot_ids:
            cur.execute(
                """
                SELECT split_from_slot_id AS slot_id, bool_or(is_locked) AS locked
                  FROM timetable_entries
                 WHERE split_from_slot_id = ANY(%s)
                 GROUP BY split_from_slot_id
                """,
                (slot_ids,),
            )
            split_locked = {row["slot_id"]: bool(row["locked"]) for row in cur.fetchall()}

        teachers_by_slot: dict[int, list[Enseignant]] = {}
        if slot_ids:
            cur.execute(
                """
                SELECT st.slot_id, te.id, u.acronym, u.first_name, u.last_name,
                       tc.name AS category_name, tc.weekly_max_hours, tc.daily_max_hours,
                       tc.max_consecutive_courses, tc.group_days, u.wants_same_room
                  FROM slot_teachers st
                  JOIN teachers te ON te.id = st.teacher_id
                  JOIN users u ON u.id = te.user_id
                  LEFT JOIN teacher_categories tc ON tc.id = te.category_id
                 WHERE st.slot_id = ANY(%s)
                """,
                (slot_ids,),
            )
            for row in cur.fetchall():
                teachers_by_slot.setdefault(row["slot_id"], []).append(_enseignant(row))

        # Enseignants autorisés par enseignement et par type de cours (table teacher_teachings)
        teachers_by_teaching_and_type: dict[tuple[int, str], list[Enseignant]] = {}
        hours_by_teacher_teaching_type: dict[tuple[int, int, str], float] = {}
        if teaching_ids:
            cur.execute(
                """
                SELECT tt.teaching_id, tt.course_type, tt.hours,
                       te.id, u.acronym, u.first_name, u.last_name,
                       tc.name AS category_name, tc.weekly_max_hours, tc.daily_max_hours,
                       tc.max_consecutive_courses, tc.group_days, u.wants_same_room
                  FROM teacher_teachings tt
                  JOIN teachers te ON te.id = tt.teacher_id
                  JOIN users u ON u.id = te.user_id
                  LEFT JOIN teacher_categories tc ON tc.id = te.category_id
                 WHERE tt.teaching_id = ANY(%s)
                 ORDER BY u.last_name, u.first_name
                """,
                (teaching_ids,),
            )
            for row in cur.fetchall():
                key = (row["teaching_id"], row["course_type"])
                ens = _enseignant(row)
                teachers_by_teaching_and_type.setdefault(key, []).append(ens)
                if row["hours"] is not None:
                    hours_by_teacher_teaching_type[
                        (row["id"], row["teaching_id"], row["course_type"])
                    ] = float(row["hours"])

        # Salles possibles par enseignement et par type de cours.
        cur.execute(
            """
            SELECT tr.teaching_id, tr.course_type, tr.room_id,
                   r.name, r.seat_capacity, r.computer_capacity, r.exam_capacity
              FROM teaching_rooms tr
              JOIN rooms r ON r.id = tr.room_id
            """
        )
        rooms_by_teaching: dict[tuple[int, str], list[Salle]] = {}
        for row in cur.fetchall():
            rooms_by_teaching.setdefault((row["teaching_id"], row["course_type"]), []).append(
                Salle(
                    row["room_id"],
                    row["name"],
                    row["seat_capacity"],
                    row["computer_capacity"],
                    row["exam_capacity"],
                )
            )

    def split_kept(row: dict[str, Any]) -> bool:
        """Le TD de ce créneau a été découpé, et ses TP restent après l'écriture."""
        return row["id"] in split_locked and (keep_placed or split_locked[row["id"]])

    def stays(row: dict[str, Any]) -> bool:
        # Les TP gardés d'un découpage restent tous en place, même non verrouillés
        return _reste_en_place(row, keep_placed or split_kept(row))

    fixed_entry_ids = [row["entry_id"] for row in slot_rows if stays(row)]
    unslotted_rows = _entrees_sans_creneau(conn, week_id, promotion_id, keep_placed)
    rooms_by_entry, teachers_by_entry = _placement_reel(
        conn, fixed_entry_ids + [row["id"] for row in unslotted_rows]
    )

    courses: list[Cours] = []
    for row in slot_rows:
        if split_kept(row) and not stays(row):
            # TD découpé : son premier TP est en attente (ou supprimé) et y reste, le TD n'est pas
            # recréé à côté de ses TP
            continue
        if stays(row) and row["id"] in split_locked:
            # Premier TP d'un découpage : son public et son type sont ceux du TP, pas du TD
            audience = _public(
                groups, promotion_id, row["entry_group_id"], row["entry_subgroup_id"]
            )
        else:
            audience = _public(groups, promotion_id, row["group_id"], row["subgroup_id"])
        if audience is None:
            # Le créneau vise un public qui n'est plus rattaché à la promotion.
            continue

        course_type = row["course_type"]
        required_rooms = rooms_by_teaching.get((row["teaching_id"], row["course_type"]))
        teachers = teachers_by_slot.get(row["id"], [])
        duration_minutes = row["duration_minutes"]
        tiers_temps = (
            row["is_evaluation"],
            row["is_extra_time_included"],
            row["extra_time_minutes"],
        )
        day_index: int | None = None
        start_time: str | None = None
        if stays(row):
            course_type = row["entry_course_type"]
            day_index = WEEKDAY_TO_INDEX.get(row["weekday"])
            start_time = _hhmm(row["start_time"])
            # Un cours qui reste en place garde ce qui a été choisi après son placement (à la main
            # ou par une génération précédente), et non ce que prévoit le créneau prévisionnel.
            required_rooms = rooms_by_entry.get(row["entry_id"], [])
            teachers = teachers_by_entry.get(row["entry_id"], [])
            duration_minutes = row["entry_duration_minutes"]
            tiers_temps = (
                row["entry_is_evaluation"],
                row["entry_is_extra_time_included"],
                row["entry_extra_time_minutes"],
            )
        reserved_minutes = duree_reservee_minutes(duration_minutes, *tiers_temps)

        is_autonomous = bool(row.get("is_autonomous", False))

        allows_autonomy = bool(row.get("allows_autonomy", False))

        possible_teachers: list[Enseignant] | None = None
        heures_max: dict[int, float] = {}
        if not teachers and not is_autonomous and not allows_autonomy:
            key = (row["teaching_id"], row["course_type"])
            possible_teachers = list(teachers_by_teaching_and_type.get(key, []))
            for ens in possible_teachers:
                h_limit = hours_by_teacher_teaching_type.get(
                    (ens.id, row["teaching_id"], row["course_type"])
                )
                if h_limit is not None:
                    heures_max[ens.id] = h_limit
        elif teachers and allows_autonomy:
            # Un cours qui peut passer en autonomie le fait quand son enseignant a atteint les heures
            # prévues pour lui sur cette ressource : ces heures doivent donc être connues du solveur.
            for ens in teachers:
                h_limit = hours_by_teacher_teaching_type.get(
                    (ens.id, row["teaching_id"], row["course_type"])
                )
                if h_limit is not None:
                    heures_max[ens.id] = h_limit

        courses.append(
            Cours(
                row["id"],
                Matiere(row["teaching_id"], row["apogee_code"], row["title"]),
                [audience],
                TypeCours[course_type],
                teachers,
                reserved_minutes / 60,
                required_rooms,
                _requires_computers(row),
                _rooms_count(row),
                day_index,
                start_time,
                is_autonomous=is_autonomous,
                enseignants_possibles=possible_teachers,
                heures_max_par_enseignant=heures_max if heures_max else None,
                autonomie_possible=allows_autonomy,
                est_evaluation=bool(row.get("is_evaluation", False)),
                duree_saisie=duration_minutes / 60
                if reserved_minutes != duration_minutes
                else None,
            )
        )

    if not slot_rows:
        # Aucun créneau prévisionnel : les cours sans créneau ne font pas une génération à eux seuls
        return courses
    courses.extend(
        _cours_sans_creneau(unslotted_rows, groups, promotion_id, rooms_by_entry, teachers_by_entry)
    )
    return courses


def _public(
    groups: dict[tuple[str, int], Groupe],
    promotion_id: int,
    group_id: int | None,
    subgroup_id: int | None,
) -> Groupe | None:
    """Le public d'un créneau ou d'un cours : son sous-groupe, sinon son groupe, sinon la promotion."""
    if subgroup_id is not None:
        return groups.get((TypeGroupe.SOUS_GROUPE, subgroup_id))
    if group_id is not None:
        return groups.get((TypeGroupe.GROUPE, group_id))
    return groups.get((TypeGroupe.PROMOTION, promotion_id))


def _entrees_sans_creneau(
    conn: Connection, week_id: int, promotion_id: int, keep_placed: bool
) -> list[dict[str, Any]]:
    """
    Cours posés de la promotion sans créneau prévisionnel qui restent après l'écriture : tous en
    complétant, ceux que garde `GARDE_EN_REPARTANT_DE_ZERO` en repartant de zéro.
    """
    with conn.cursor() as cur:
        cur.execute(
            f"""
            SELECT te.id, te.course_type, te.group_id, te.subgroup_id, te.weekday, te.start_time,
                   te.duration_minutes, te.is_autonomous, te.is_evaluation,
                   te.is_extra_time_included, te.extra_time_minutes,
                   t.id AS teaching_id, t.apogee_code, t.title
              FROM timetable_entries te
              JOIN teachings t ON t.id = te.teaching_id
             WHERE te.week_id = %s
               AND te.promotion_id = %s
               AND te.slot_id IS NULL
               AND te.weekday IS NOT NULL
               AND te.start_time IS NOT NULL
               AND (%s OR {GARDE_EN_REPARTANT_DE_ZERO})
             ORDER BY te.id
            """,
            (week_id, promotion_id, keep_placed),
        )
        return list(cur.fetchall())


def _cours_sans_creneau(
    rows: list[dict[str, Any]],
    groups: dict[tuple[str, int], Groupe],
    promotion_id: int,
    rooms_by_entry: dict[int, list[Salle]],
    teachers_by_entry: dict[int, list[Enseignant]],
) -> list[Cours]:
    """
    Cours fixés, qui occupent leur public, leurs salles et leurs enseignants. Ils n'ont pas de
    créneau à réécrire : leur identifiant est l'opposé de celui du cours, pour ne jamais
    rencontrer celui d'un créneau (`writer.write_timetable` ignore un créneau inconnu).
    """
    courses: list[Cours] = []
    for row in rows:
        audience = _public(groups, promotion_id, row["group_id"], row["subgroup_id"])
        if audience is None:
            continue
        courses.append(
            Cours(
                -row["id"],
                Matiere(row["teaching_id"], row["apogee_code"], row["title"]),
                [audience],
                TypeCours[row["course_type"]],
                teachers_by_entry.get(row["id"], []),
                duree_reservee_minutes(
                    row["duration_minutes"],
                    row["is_evaluation"],
                    row["is_extra_time_included"],
                    row["extra_time_minutes"],
                )
                / 60,
                rooms_by_entry.get(row["id"], []),
                id_jour=WEEKDAY_TO_INDEX.get(row["weekday"]),
                heure_debut=_hhmm(row["start_time"]),
                is_autonomous=bool(row["is_autonomous"]),
                est_evaluation=bool(row["is_evaluation"]),
                duree_saisie=row["duration_minutes"] / 60,
            )
        )
    return courses


def _reste_en_place(row: dict[str, Any], keep_placed: bool) -> bool:
    return reste_en_place(
        est_pose=row["weekday"] is not None and row["start_time"] is not None,
        est_verrouille=bool(row["is_locked"]),
        conserver_les_cours_places=keep_placed,
    )


def _placement_reel(
    conn: Connection, entry_ids: list[int]
) -> tuple[dict[int, list[Salle]], dict[int, list[Enseignant]]]:
    """
    Salles et enseignants réellement attribués à des cours placés.

    Ceux du créneau prévisionnel ne suffisent pas : la salle ou l'enseignant a pu être changé à
    la main après le placement, et un cours qui reste en place doit garder exactement ces choix.
    Un enseignant choisi par le solveur n'est d'ailleurs connu qu'ici : le créneau n'en a pas.
    """
    rooms: dict[int, list[Salle]] = {}
    teachers: dict[int, list[Enseignant]] = {}
    if not entry_ids:
        return rooms, teachers

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT ter.timetable_entry_id, r.id, r.name,
                   r.seat_capacity, r.computer_capacity, r.exam_capacity
              FROM timetable_entry_rooms ter
              JOIN rooms r ON r.id = ter.room_id
             WHERE ter.timetable_entry_id = ANY(%s)
            """,
            (entry_ids,),
        )
        for row in cur.fetchall():
            rooms.setdefault(row["timetable_entry_id"], []).append(
                Salle(
                    row["id"],
                    row["name"],
                    row["seat_capacity"],
                    row["computer_capacity"],
                    row["exam_capacity"],
                )
            )

        cur.execute(
            """
            SELECT tet.timetable_entry_id, te.id, u.acronym, u.first_name, u.last_name,
                       tc.name AS category_name, tc.weekly_max_hours, tc.daily_max_hours,
                       tc.max_consecutive_courses, tc.group_days, u.wants_same_room
              FROM timetable_entry_teachers tet
              JOIN teachers te ON te.id = tet.teacher_id
              JOIN users u ON u.id = te.user_id
                  LEFT JOIN teacher_categories tc ON tc.id = te.category_id
             WHERE tet.timetable_entry_id = ANY(%s)
            """,
            (entry_ids,),
        )
        for row in cur.fetchall():
            teachers.setdefault(row["timetable_entry_id"], []).append(_enseignant(row))

    return rooms, teachers


def _gaps_from_available(spans: list[tuple[str, str, str]]) -> list[tuple[str, str, str]]:
    gaps: list[tuple[str, str, str]] = []
    cursor = DAY_START
    sorted_spans = sorted(spans, key=lambda s: s[0])
    for start, end, nature in sorted_spans:
        if start > cursor:
            gaps.append((cursor, start, nature))
        cursor = max(cursor, end)
    if cursor < DAY_END:
        last_nature = sorted_spans[-1][2] if sorted_spans else "STRICT"
        gaps.append((cursor, DAY_END, last_nature))
    return gaps


def _subtract_spans(
    sources: list[tuple[str, str, str]],
    cuts: list[tuple[str, str, str]],
) -> list[tuple[str, str, str]]:
    current = list(sources)
    for cut_start, cut_end, _ in cuts:
        next_spans: list[tuple[str, str, str]] = []
        for s_start, s_end, s_nature in current:
            if cut_end <= s_start or cut_start >= s_end:
                next_spans.append((s_start, s_end, s_nature))
            else:
                if s_start < cut_start:
                    next_spans.append((s_start, cut_start, s_nature))
                if cut_end < s_end:
                    next_spans.append((cut_end, s_end, s_nature))
        current = next_spans
    return current


def _is_exceptional_row(row: dict[str, Any]) -> bool:
    return row.get("recurrent") is False and row.get("week_id", 1) is not None


def _to_unavailable_ranges(
    rows: list[dict[str, Any]],
) -> dict[tuple[str, str], list[tuple[str, str, str]]]:
    """
    Plages saisies -> plages d'indisponibilité, par (clé, jour).

    La base conserve la saisie telle quelle : « disponible de 8 h à 12 h » ou « indisponible
    de 14 h à 16 h ». Le solveur ne connaît que l'indisponibilité, donc une journée décrite en
    « disponible » devient tout ce qui reste en dehors des plages déclarées.
    Chaque plage porte sa nature ('STRICT' ou 'FLEXIBLE').
    Les règles exceptionnelles (recurrent=False, week_id renseigné) sont prioritaires sur les
    règles récurrentes.
    """
    by_key: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for row in rows:
        key = (row["key"], row["weekday"])
        by_key.setdefault(key, []).append(row)

    result: dict[tuple[str, str], list[tuple[str, str, str]]] = {}

    for key, key_rows in by_key.items():
        rec_avail: list[tuple[str, str, str]] = []
        rec_unavail: list[tuple[str, str, str]] = []
        exc_avail: list[tuple[str, str, str]] = []
        exc_unavail: list[tuple[str, str, str]] = []

        for row in key_rows:
            kind_lower = str(row["kind"]).lower()
            if kind_lower == "preferred":
                continue
            nature = (row.get("nature") or "STRICT").upper()
            span = (_hhmm(row["start_time"]), _hhmm(row["end_time"]), nature)
            is_avail = kind_lower == "available"
            if _is_exceptional_row(row):
                (exc_avail if is_avail else exc_unavail).append(span)
            else:
                (rec_avail if is_avail else rec_unavail).append(span)

        rec_unavailable = list(rec_unavail)
        if rec_avail:
            rec_unavailable.extend(_gaps_from_available(rec_avail))

        if not exc_avail and not exc_unavail:
            if rec_unavailable:
                result[key] = rec_unavailable
            continue

        effective_unavailable = rec_unavailable
        if exc_avail:
            overlaps_rec_unavail = any(
                ea_start < ru_end and ru_start < ea_end
                for ea_start, ea_end, _ in exc_avail
                for ru_start, ru_end, _ in rec_unavailable
            )
            if rec_avail or overlaps_rec_unavail:
                effective_unavailable = _subtract_spans(rec_unavailable, exc_avail)
            else:
                effective_unavailable = list(rec_unavailable) + _gaps_from_available(exc_avail)

        final_spans = effective_unavailable + exc_unavail
        if final_spans:
            result[key] = final_spans

    return result


def load_replaced_promotions(conn: Connection, week_id: int, promotion_id: int) -> list[int]:
    """
    Autres promotions dont l'emploi du temps de cette semaine va être refait à partir de zéro : une
    demande « à partir des créneaux prévisionnels » les attend dans la file. Leurs cours non
    verrouillés vont être effacés, ils n'ont donc pas à occuper les enseignants et les salles.
    """
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT DISTINCT promotion_id
              FROM generations
             WHERE week_id = %s
               AND promotion_id != %s
               AND status = 'pending'
               AND from_scratch
            """,
            (week_id, promotion_id),
        )
        return sorted(row["promotion_id"] for row in cur.fetchall())


def load_teacher_unavailabilities(
    conn: Connection,
    year_id: int,
    week_id: int,
    exclude_promotion_id: int | None = None,
    replaced_promotion_ids: Sequence[int] = (),
) -> list[IndisponibiliteEnseignant]:
    """
    Règles de l'année, plus celles propres à cette semaine, ainsi que les créneaux
    déjà occupés par d'autres promotions pour la même semaine. Les cours des promotions de
    `replaced_promotion_ids` ne comptent pas, sauf ceux que leur génération gardera
    (`GARDE_EN_REPARTANT_DE_ZERO` : verrouillés, reports, TP d'un découpage dont l'un est
    verrouillé) : les autres vont être remplacés.
    """
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT u.acronym AS key,
                   ta.weekday,
                   ta.kind,
                   ta.nature,
                   ta.start_time,
                   ta.end_time,
                   ta.recurrent,
                   ta.week_id
              FROM teacher_availabilities ta
              JOIN teachers te ON te.id = ta.teacher_id
              JOIN users u ON u.id = te.user_id
                  LEFT JOIN teacher_categories tc ON tc.id = te.category_id
             WHERE te.year_id = %s
               AND (ta.week_id IS NULL OR ta.week_id = %s)
               AND ta.kind != 'preferred'
            """,
            (year_id, week_id),
        )
        rows = list(cur.fetchall())

        cur.execute(
            f"""
            SELECT u.acronym AS key,
                   te.weekday,
                   'unavailable' AS kind,
                   'strict' AS nature,
                   te.start_time,
                   (te.start_time + make_interval(mins => {DUREE_RESERVEE_TE}))::time AS end_time,
                   false AS recurrent,
                   te.week_id
              FROM timetable_entries te
              JOIN timetable_entry_teachers tet ON tet.timetable_entry_id = te.id
              JOIN teachers t ON t.id = tet.teacher_id
              JOIN users u ON u.id = t.user_id
             WHERE te.week_id = %s
               AND te.weekday IS NOT NULL
               AND te.start_time IS NOT NULL
               AND (%s::int IS NULL OR te.promotion_id != %s::int)
               AND ({GARDE_EN_REPARTANT_DE_ZERO} OR te.promotion_id != ALL(%s::int[]))
            """,
            (week_id, exclude_promotion_id, exclude_promotion_id, list(replaced_promotion_ids)),
        )
        rows.extend(cur.fetchall())

    result: list[IndisponibiliteEnseignant] = []
    for (acronym, weekday), spans in _to_unavailable_ranges(rows).items():
        jour = INDEX_TO_JOUR.get(WEEKDAY_TO_INDEX.get(weekday, -1))
        if jour is None:
            continue
        for start, end, nature in spans:
            result.append(IndisponibiliteEnseignant(0, acronym, jour, start, end, nature=nature))
    return result


def load_teacher_preferences(
    conn: Connection,
    year_id: int,
    week_id: int,
) -> list[PreferenceEnseignant]:
    """Créneaux horaires souhaités (kind='preferred') déclarés par les enseignants."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT ta.id,
                   u.acronym AS key,
                   ta.weekday,
                   ta.start_time,
                   ta.end_time
              FROM teacher_availabilities ta
              JOIN teachers te ON te.id = ta.teacher_id
              JOIN users u ON u.id = te.user_id
                  LEFT JOIN teacher_categories tc ON tc.id = te.category_id
             WHERE te.year_id = %s
               AND (ta.week_id IS NULL OR ta.week_id = %s)
               AND ta.kind = 'preferred'
            """,
            (year_id, week_id),
        )
        rows = cur.fetchall()

    result: list[PreferenceEnseignant] = []
    for row in rows:
        jour = INDEX_TO_JOUR.get(WEEKDAY_TO_INDEX.get(row["weekday"], -1))
        if jour is None:
            continue
        result.append(
            PreferenceEnseignant(
                row["id"],
                row["key"],
                jour,
                _hhmm(row["start_time"]),
                _hhmm(row["end_time"]),
            )
        )
    return result


def load_room_unavailabilities(
    conn: Connection,
    year_id: int,
    week_id: int,
    exclude_promotion_id: int | None = None,
    replaced_promotion_ids: Sequence[int] = (),
) -> list[IndisponibiliteSalle]:
    """Comme `load_teacher_unavailabilities`, pour les salles."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT r.name AS key,
                   ra.weekday,
                   ra.kind,
                   ra.nature,
                   ra.start_time,
                   ra.end_time,
                   ra.recurrent,
                   ra.week_id
              FROM room_availabilities ra
              JOIN rooms r ON r.id = ra.room_id
             WHERE ra.year_id = %s
               AND (ra.week_id IS NULL OR ra.week_id = %s)
            """,
            (year_id, week_id),
        )
        rows = list(cur.fetchall())

        cur.execute(
            f"""
            SELECT r.name AS key,
                   te.weekday,
                   'unavailable' AS kind,
                   'strict' AS nature,
                   te.start_time,
                   (te.start_time + make_interval(mins => {DUREE_RESERVEE_TE}))::time AS end_time,
                   false AS recurrent,
                   te.week_id
              FROM timetable_entries te
              JOIN timetable_entry_rooms ter ON ter.timetable_entry_id = te.id
              JOIN rooms r ON r.id = ter.room_id
             WHERE te.week_id = %s
               AND te.weekday IS NOT NULL
               AND te.start_time IS NOT NULL
               AND (%s::int IS NULL OR te.promotion_id != %s::int)
               AND ({GARDE_EN_REPARTANT_DE_ZERO} OR te.promotion_id != ALL(%s::int[]))
            """,
            (week_id, exclude_promotion_id, exclude_promotion_id, list(replaced_promotion_ids)),
        )
        rows.extend(cur.fetchall())

    result: list[IndisponibiliteSalle] = []
    for (room_name, weekday), spans in _to_unavailable_ranges(rows).items():
        jour = INDEX_TO_JOUR.get(WEEKDAY_TO_INDEX.get(weekday, -1))
        if jour is None:
            continue
        for start, end, nature in spans:
            result.append(IndisponibiliteSalle(0, room_name, jour, start, end, nature=nature))
    return result


def load_previous_week_slots(
    conn: Connection, week_id: int, promotion_id: int
) -> CreneauxPrecedents:
    """
    Jour et heure de chaque cours placé la semaine précédente (numéro - 1, même année) pour cette
    promotion, tels qu'ils sont dans l'emploi du temps : retouches à la main comprises, cours en
    attente exclus. Les numéros de semaine se suivent (les vacances n'en sont pas) : la semaine 1
    n'a pas de semaine précédente, et aucune requête ne la cherche.
    """
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT prev.id
              FROM weeks cur
              JOIN weeks prev ON prev.year_id = cur.year_id AND prev.number = cur.number - 1
             WHERE cur.id = %s AND cur.number > 1
            """,
            (week_id,),
        )
        previous = cur.fetchone()
        if previous is None:
            return {}

        cur.execute(
            """
            SELECT teaching_id, course_type, promotion_id, group_id, subgroup_id, weekday, start_time
              FROM timetable_entries
             WHERE week_id = %s
               AND promotion_id = %s
               AND weekday IS NOT NULL
               AND start_time IS NOT NULL
            """,
            (previous["id"], promotion_id),
        )
        rows = cur.fetchall()

    slots: CreneauxPrecedents = {}
    for row in rows:
        # Même clé que `planning.regularite.cle_cours` : enseignement, type, public
        if row["subgroup_id"] is not None:
            audience = (TypeGroupe.SOUS_GROUPE, row["subgroup_id"])
        elif row["group_id"] is not None:
            audience = (TypeGroupe.GROUPE, row["group_id"])
        else:
            audience = (TypeGroupe.PROMOTION, row["promotion_id"])
        day_index = WEEKDAY_TO_INDEX.get(row["weekday"])
        if day_index is None:
            continue
        key = (row["teaching_id"], row["course_type"], *audience)
        slots.setdefault(key, set()).add((day_index, _hhmm(row["start_time"])))
    return slots


def load_lunch_break(conn: Connection, year_id: int) -> tuple[str, str, int]:
    """Pause déjeuner de l'année : fenêtre et durée, ex. (« 12:00 », « 14:00 », 60) (#232)."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT lunch_start_time, lunch_end_time, lunch_minutes FROM years WHERE id = %s",
            (year_id,),
        )
        row = cur.fetchone()
        if row is None:
            raise LookupError(f"Année {year_id} introuvable.")
        return _hhmm(row["lunch_start_time"]), _hhmm(row["lunch_end_time"]), row["lunch_minutes"]


def week_year_id(conn: Connection, week_id: int) -> int:
    with conn.cursor() as cur:
        cur.execute("SELECT year_id FROM weeks WHERE id = %s", (week_id,))
        row = cur.fetchone()
        if row is None:
            raise LookupError(f"Semaine {week_id} introuvable.")
        return row["year_id"]


def week_is_completed(conn: Connection, week_id: int) -> bool:
    """Semaine marquée « réalisée » : son emploi du temps ne se modifie plus."""
    with conn.cursor() as cur:
        cur.execute("SELECT is_completed FROM weeks WHERE id = %s", (week_id,))
        row = cur.fetchone()
        return bool(row and row["is_completed"])


def load_future_cm_teachings(conn: Connection, week_id: int, promotion_id: int) -> set[int]:
    """
    Identifiants des enseignements dont le CM n'a pas encore eu lieu pour cette promotion
    (aucun CM placé dans une semaine antérieure de l'année) et qui ont un CM prévu ou
    reporté dans une semaine future de la même année.
    """
    with conn.cursor() as cur:
        cur.execute("SELECT year_id, number FROM weeks WHERE id = %s", (week_id,))
        current_week = cur.fetchone()
        if current_week is None:
            return set()

        year_id = current_week["year_id"]
        week_number = current_week["number"]

        # Enseignements ayant déjà eu au moins un CM placé dans les semaines antérieures
        cur.execute(
            """
            SELECT DISTINCT te.teaching_id
              FROM timetable_entries te
              JOIN weeks w ON w.id = te.week_id
             WHERE w.year_id = %s
               AND w.number < %s
               AND te.promotion_id = %s
               AND te.course_type = 'CM'
               AND te.weekday IS NOT NULL
               AND te.start_time IS NOT NULL
            """,
            (year_id, week_number, promotion_id),
        )
        past_cm_teachings = {row["teaching_id"] for row in cur.fetchall()}

        # Enseignements ayant un CM prévu dans les semaines futures de la même année
        cur.execute(
            """
            SELECT DISTINCT s.teaching_id
              FROM slots s
              JOIN weeks w ON w.id = s.week_id
         LEFT JOIN groups g ON g.id = s.group_id
            WHERE w.year_id = %s
              AND w.number > %s
              AND s.course_type = 'CM'
              AND COALESCE(s.promotion_id, g.promotion_id) = %s
            """,
            (year_id, week_number, promotion_id),
        )
        future_cm_teachings = {row["teaching_id"] for row in cur.fetchall()}

    return future_cm_teachings - past_cm_teachings


def load_week_holidays(conn: Connection, week_id: int) -> set[int]:
    """
    Indices des jours (0=Lundi, 1=Mardi, 2=Mercredi, 3=Jeudi, 4=Vendredi, 5=Samedi)
    qui tombent sur un jour férié ou une période de vacances active.
    """
    with conn.cursor() as cur:
        cur.execute("SELECT start_date, end_date, year_id FROM weeks WHERE id = %s", (week_id,))
        week_row = cur.fetchone()
        if not week_row or not week_row["start_date"]:
            return set()

        start_date = week_row["start_date"]
        end_date = week_row["end_date"] or start_date
        year_id = week_row["year_id"]

        cur.execute(
            """
            SELECT start_date, end_date
              FROM holidays
             WHERE year_id = %s
               AND is_active = true
               AND start_date <= %s
               AND end_date >= %s
            """,
            (year_id, end_date, start_date),
        )
        holiday_rows = cur.fetchall()

    if not holiday_rows:
        return set()

    closed_days: set[int] = set()
    for day_idx in range(6):  # 0: Lundi .. 5: Samedi
        day_date = start_date + datetime.timedelta(days=day_idx)
        for h in holiday_rows:
            if h["start_date"] <= day_date <= h["end_date"]:
                closed_days.add(day_idx)
                break

    return closed_days
