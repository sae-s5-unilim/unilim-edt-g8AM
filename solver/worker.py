"""
Worker de génération des emplois du temps.

Il ne reçoit aucune requête : il dépile les demandes déposées par l'API dans la table
`generations`, résout, écrit le résultat, et recommence. C'est ce qui permet à l'écran de
répondre tout de suite là où l'ancien service Flask faisait attendre l'utilisateur pendant
toute la résolution, derrière un délai d'attente de deux minutes.

Lancement : `python worker.py` (voir README.md).
"""

from __future__ import annotations

import contextlib
import json
import logging
import os
import signal
import sys
import time
from types import FrameType
from typing import Any

import psycopg
from psycopg.rows import dict_row

import annulation
import repository
from generation import do_generation
from writer import write_timetable

LOG_FORMAT = "%(asctime)s %(levelname)s %(message)s"
logging.basicConfig(level=logging.INFO, format=LOG_FORMAT)
logger = logging.getLogger("solver")

DATABASE_URL = os.environ.get("DATABASE_URL", "")
POLL_SECONDS = float(os.environ.get("SOLVER_POLL_SECONDS", "2"))
"""Une demande abandonnée par un worker interrompu repasse en attente après ce délai."""
STALE_MINUTES = int(os.environ.get("SOLVER_STALE_MINUTES", "60"))
"""Attente avant de retenter quand la base ne répond pas (démarrage, redémarrage)."""
RECONNECT_SECONDS = float(os.environ.get("SOLVER_RECONNECT_SECONDS", "5"))
"""
Âge minimum d'une demande avant de la prendre. L'écran dépose les demandes de plusieurs promotions
l'une après l'autre : ce délai laisse arriver toutes celles d'un même envoi, pour savoir quelles
promotions vont être refaites (`repository.load_replaced_promotions`) avant de résoudre la première.
"""
CLAIM_DELAY_SECONDS = 1

_stopping = False


def _request_stop(signum: int, _frame: FrameType | None) -> None:
    """Arrêt propre : la demande en cours va jusqu'au bout, puis le worker sort."""
    global _stopping
    _stopping = True
    logger.info("Signal %s reçu, arrêt après la demande en cours.", signum)


def connect() -> psycopg.Connection:
    if not DATABASE_URL:
        raise SystemExit("DATABASE_URL est obligatoire (voir .env.example).")
    return psycopg.connect(DATABASE_URL, row_factory=dict_row, autocommit=False)


def release_stale(conn: psycopg.Connection) -> int:
    """Remet en attente les demandes qu'un worker interrompu a laissées « en cours »."""
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE generations SET status = 'pending', started_at = NULL"
            " WHERE status = 'running' AND started_at < now() - make_interval(mins => %s)",
            (STALE_MINUTES,),
        )
        released = cur.rowcount
    conn.commit()
    return released


def claim_next(conn: psycopg.Connection) -> dict[str, Any] | None:
    """
    Prend la plus ancienne demande en attente et la marque « en cours ».

    `FOR UPDATE SKIP LOCKED` : deux workers lancés en même temps ne peuvent pas prendre la
    même demande, chacun passe à la suivante.
    """
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE generations
               SET status = 'running', started_at = now()
             WHERE id = (
                   SELECT id FROM generations
                    WHERE status = 'pending'
                      AND created_at <= now() - make_interval(secs => %s)
                    ORDER BY created_at
                    LIMIT 1
                      FOR UPDATE SKIP LOCKED
             )
            RETURNING id, week_id, promotion_id, from_scratch, constraints, parameters
            """,
            (CLAIM_DELAY_SECONDS,),
        )
        ticket = cur.fetchone()
    conn.commit()
    return ticket


def normalize_errors(
    raw_errors: list[dict[str, Any]], course_types: dict[int, str]
) -> list[dict[str, Any]]:
    """Met les refus du solveur au format que l'API sait relire (`GenerationError`)."""
    normalized: list[dict[str, Any]] = []
    for error in raw_errors:
        slot_id = error.get("slotId")
        normalized.append(
            {
                "slotId": slot_id if isinstance(slot_id, int) else None,
                "courseCode": error.get("courseCode"),
                "group": error.get("group"),
                "teacherIds": [t for t in error.get("teacherIds", []) if isinstance(t, int)],
                "courseType": course_types.get(slot_id),
                "code": error.get("code", "UNKNOWN_ERROR"),
                "reason": error.get("reason", ""),
            }
        )
    return normalized


def finish(
    conn: psycopg.Connection,
    generation_id: int,
    status: str,
    placed_count: int | None = None,
    errors: list[dict[str, Any]] | None = None,
    failure_reason: str | None = None,
    solver_status: str | None = None,
    solver_status_label: str | None = None,
    duration_seconds: float | None = None,
    objective_value: float | None = None,
    preference_scores: dict[str, Any] | None = None,
) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE generations"
            "   SET status = %s::generation_status, placed_count = %s, errors = %s,"
            "       failure_reason = %s, solver_status = %s, solver_status_label = %s,"
            "       duration_seconds = %s, objective_value = %s, preference_scores = %s,"
            "       finished_at = now()"
            # Une demande annulée le reste, même si le calcul se termine après coup
            " WHERE id = %s AND status <> 'cancelled'",
            (
                status,
                placed_count,
                json.dumps(errors) if errors is not None else None,
                failure_reason,
                solver_status,
                solver_status_label,
                duration_seconds,
                objective_value,
                json.dumps(preference_scores) if preference_scores is not None else None,
                generation_id,
            ),
        )
    conn.commit()


def process(conn: psycopg.Connection, ticket: dict[str, Any]) -> None:
    generation_id = ticket["id"]
    week_id = ticket["week_id"]
    promotion_id = ticket["promotion_id"]
    from_scratch = ticket["from_scratch"]
    constraints = ticket["constraints"] or {}
    parameters = ticket["parameters"] or {}

    logger.info(
        "Demande %s : semaine %s, promotion %s, %s.",
        generation_id,
        week_id,
        promotion_id,
        "à partir des créneaux prévisionnels" if from_scratch else "en complétant l'existant",
    )

    # La semaine a pu être marquée réalisée après le dépôt de la demande : on n'y touche plus
    if repository.week_is_completed(conn, week_id):
        finish(
            conn,
            generation_id,
            "failed",
            failure_reason="Cette semaine est marquée réalisée : rouvrez-la pour la générer.",
        )
        return

    year_id = repository.week_year_id(conn, week_id)
    courses = repository.load_courses(conn, week_id, promotion_id, keep_placed=not from_scratch)
    rooms = repository.load_rooms(conn)

    if not courses:
        finish(
            conn,
            generation_id,
            "failed",
            failure_reason="Aucun créneau prévisionnel à placer pour cette promotion cette semaine.",
        )
        return
    if not rooms:
        finish(conn, generation_id, "failed", failure_reason="Aucune salle enregistrée.")
        return

    # Les promotions refaites juste après celle-ci ne la bloquent pas avec leurs anciens cours
    replaced_promotions = repository.load_replaced_promotions(conn, week_id, promotion_id)
    if replaced_promotions:
        logger.info(
            "Demande %s : anciens cours non verrouillés ignorés pour les promotions %s, refaites ensuite.",
            generation_id,
            replaced_promotions,
        )
    teacher_unavailabilities = repository.load_teacher_unavailabilities(
        conn,
        year_id,
        week_id,
        exclude_promotion_id=promotion_id,
        replaced_promotion_ids=replaced_promotions,
    )
    teacher_preferences = repository.load_teacher_preferences(conn, year_id, week_id)
    room_unavailabilities = repository.load_room_unavailabilities(
        conn,
        year_id,
        week_id,
        exclude_promotion_id=promotion_id,
        replaced_promotion_ids=replaced_promotions,
    )

    # Pour reproduire, si possible, les créneaux de la semaine précédente
    previous_week_slots = repository.load_previous_week_slots(conn, week_id, promotion_id)
    # Pour respecter l'ordre pédagogique CM avant TD/TP d'une semaine à l'autre
    future_cm_teachings = repository.load_future_cm_teachings(conn, week_id, promotion_id)
    # Jours fériés ou chômés de la semaine
    week_holidays = repository.load_week_holidays(conn, week_id)
    if week_holidays:
        logger.info(
            "Demande %s : jours fériés ou chômés pour la semaine %s : %s",
            generation_id,
            week_id,
            week_holidays,
        )

    # Annulée pendant la préparation : inutile de calculer
    if _annulation_demandee(conn, generation_id):
        logger.info("Demande %s annulée avant le calcul.", generation_id)
        return

    result = do_generation(
        courses,
        rooms,
        teacher_unavailabilities,
        room_unavailabilities,
        constraints=constraints,
        parametres=parameters,
        creneaux_precedents=previous_week_slots,
        cm_futurs=future_cm_teachings,
        jours_feries=week_holidays,
        pause=repository.load_lunch_break(conn, year_id),
        preferences_enseignants=teacher_preferences,
        # La connexion du worker est libre pendant le calcul : la surveillance s'en sert
        arret_demande=lambda: _annulation_demandee(conn, generation_id),
    )
    events = result.get("events", [])
    raw_errors = result.get("errors", [])
    solver_status = result.get("status")
    solver_status_label = result.get("statusLabel")
    duration_seconds = result.get("duration")
    objective_value = result.get("objectiveValue")
    preference_scores = result.get("preferenceScores")

    course_types = {course.id: course.type for course in courses}
    placed = writer_write(
        conn, generation_id, week_id, promotion_id, events, raw_errors, replace=from_scratch
    )
    if placed is None:
        logger.info("Demande %s annulée : rien n'est écrit.", generation_id)
        return
    finish(
        conn,
        generation_id,
        "done",
        placed_count=placed,
        errors=normalize_errors(raw_errors, course_types),
        solver_status=solver_status,
        solver_status_label=solver_status_label,
        duration_seconds=duration_seconds,
        objective_value=objective_value,
        preference_scores=preference_scores,
    )
    logger.info(
        "Demande %s terminée : %s cours placés, %s non placés.",
        generation_id,
        placed,
        len(raw_errors),
    )


def _annulation_demandee(conn: psycopg.Connection, generation_id: int) -> bool:
    """
    Une question par transaction, refermée aussitôt : la connexion reste libre, et la question
    suivante voit une annulation enregistrée entre-temps.
    """
    try:
        return annulation.is_cancelled(conn, generation_id)
    finally:
        conn.rollback()


def writer_write(
    conn: psycopg.Connection,
    generation_id: int,
    week_id: int,
    promotion_id: int,
    events: list[dict[str, Any]],
    unplaced: list[dict[str, Any]],
    replace: bool,
) -> int | None:
    """
    Écrit l'emploi du temps et les cours restés en attente dans une transaction : tout ou rien.
    La même transaction garde la copie des cours d'avant, pour pouvoir annuler. Renvoie `None`
    sans rien écrire si la demande a été annulée.
    """
    try:
        with conn.cursor() as cur:
            if not annulation.lock_if_running(cur, generation_id):
                conn.rollback()
                return None
            snapshot = annulation.take_snapshot(cur, week_id, promotion_id)
            ids_avant = annulation.entry_ids(cur, week_id, promotion_id)
        placed = write_timetable(conn, week_id, promotion_id, events, replace, unplaced)
        with conn.cursor() as cur:
            created = annulation.entry_ids(cur, week_id, promotion_id) - ids_avant
            annulation.store_snapshot(cur, generation_id, snapshot, created)
        conn.commit()
        return placed
    except Exception:
        conn.rollback()
        raise


def run_once(conn: psycopg.Connection) -> bool:
    """Traite une demande si elle existe. Renvoie False quand la file est vide."""
    ticket = claim_next(conn)
    if ticket is None:
        return False
    try:
        process(conn, ticket)
    except Exception as error:  # le worker ne doit jamais mourir sur une demande
        with contextlib.suppress(Exception):
            conn.rollback()
        logger.exception("Demande %s en échec.", ticket["id"])
        with contextlib.suppress(Exception):
            finish(conn, ticket["id"], "failed", failure_reason=str(error)[:500])
        if isinstance(error, psycopg.Error):
            raise
    return True


def work(conn: psycopg.Connection) -> None:
    """Dépile la file tant qu'on ne demande pas l'arrêt."""
    released = release_stale(conn)
    if released:
        logger.info("%s demande(s) interrompue(s) remise(s) en attente.", released)
    logger.info("Worker prêt, file interrogée toutes les %s s.", POLL_SECONDS)

    while not _stopping:
        if not run_once(conn):
            time.sleep(POLL_SECONDS)


def main() -> int:
    """
    Le worker attend sa base au lieu de s'arrêter.

    Il démarre en même temps qu'elle, et elle peut redémarrer sous lui : sortir à la première
    connexion refusée ferait tourner le conteneur en boucle de redémarrage, sans rien traiter.
    """
    signal.signal(signal.SIGTERM, _request_stop)
    signal.signal(signal.SIGINT, _request_stop)

    while not _stopping:
        try:
            with connect() as conn:
                work(conn)
        except (psycopg.OperationalError, psycopg.Error) as error:
            if _stopping:
                break
            logger.warning(
                "Base indisponible ou connexion réinitialisée (%s). Nouvelle tentative dans %s s.",
                str(error).strip().splitlines()[0],
                RECONNECT_SECONDS,
            )
            time.sleep(RECONNECT_SECONDS)

    logger.info("Worker arrêté.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
