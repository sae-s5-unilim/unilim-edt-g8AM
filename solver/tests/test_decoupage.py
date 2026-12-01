"""
TD en autonomie découpé en TP, un par sous-groupe (`planning.autonomie`).

Deux origines : le solveur pendant une génération, ou l'administrateur à la main
(`POST /timetable-entries/:id/split`). Dans les deux cas le premier TP garde le créneau
prévisionnel du TD (`slot_id`), les autres n'en ont pas, et tous sont reliés au créneau par
`split_from_slot_id`. Ces tests vérifient qu'une génération suivante ne perd ni ne double aucun TP.
"""

from __future__ import annotations

import contextlib
import io
from typing import Any

import pytest
from ortools.sat.python import cp_model
from test_writer import _fixture_year

from generation import do_generation
from models.cours import Cours, TypeCours
from models.groupe import Groupe, TypeGroupe
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from repository import load_courses, load_room_unavailabilities
from writer import write_timetable

# --- Solveur seul ----------------------------------------------------------------------------


def _groupe() -> tuple[Groupe, Groupe, Groupe]:
    g1a = Groupe(101, "BUT1 G1A", 14, [], TypeGroupe.SOUS_GROUPE, promotion_id=3, group_id=11)
    g1b = Groupe(102, "BUT1 G1B", 14, [], TypeGroupe.SOUS_GROUPE, promotion_id=3, group_id=11)
    g1 = Groupe(11, "BUT1 G1", 28, [g1a, g1b], TypeGroupe.GROUPE, promotion_id=3)
    return g1, g1a, g1b


def _td_autonome(g1: Groupe) -> Cours:
    return Cours(
        1,
        Matiere(201, "5A.02", "SAÉ libre"),
        [g1],
        TypeCours.TD,
        [],
        2.0,
        is_autonomous=True,
        autonomie_possible=True,
    )


def _occupe_toute_la_semaine(sous_groupe: Groupe) -> list[Cours]:
    """Des cours déjà placés qui prennent toutes les journées du sous-groupe."""
    return [
        Cours(
            900 + jour,
            Matiere(300, "R1.01", "Autre"),
            [sous_groupe],
            TypeCours.TP,
            [],
            5.0 if jour == 5 else 11.5,
            id_jour=jour,
            heure_debut="08:00",
        )
        for jour in range(6)
    ]


# Deux salles de 16 places : le TD entier (28) ne tient nulle part, seuls des TP le peuvent.
SALLES_TP = [Salle(11, "B101", 16, 16, 16), Salle(12, "B102", 16, 16, 16)]


def _generer(cours: list[Cours]) -> dict[str, Any]:
    with contextlib.redirect_stdout(io.StringIO()):
        return do_generation(cours, SALLES_TP, [], [], None)


def test_un_tp_d_un_decoupage_n_est_jamais_place_sans_les_autres(monkeypatch: Any) -> None:
    from orchestration import modele

    # On force le découpage : le TP du sous-groupe B ne peut aller nulle part. Placer le TP A seul
    # perdrait le TP B, qui n'a pas de créneau à lui pour être remis en attente.
    resoudre = modele.ModeleEdt.resoudre

    def resoudre_en_decoupant(self: Any, arret_demande: Any = None) -> Any:
        for split_var in self.split_vars.values():
            self.model.Add(split_var == 1)
        return resoudre(self)

    monkeypatch.setattr(modele.ModeleEdt, "resoudre", resoudre_en_decoupant)
    g1, _, g1b = _groupe()

    resultat = _generer([_td_autonome(g1), *_occupe_toute_la_semaine(g1b)])

    assert [e for e in resultat["events"] if not e.get("isFixed")] == []
    # Le TD non placé reçoit une seule erreur, sur son créneau : il ira en attente, entier
    assert [e["slotId"] for e in resultat["errors"]] == [1]


def test_sans_place_pour_tous_les_tp_le_td_reste_entier_en_attente() -> None:
    g1, _, g1b = _groupe()

    resultat = _generer([_td_autonome(g1), *_occupe_toute_la_semaine(g1b)])

    assert [e for e in resultat["events"] if not e.get("isFixed")] == []
    assert [e["slotId"] for e in resultat["errors"]] == [1]


def test_sans_solution_seul_le_td_recoit_une_erreur(monkeypatch: Any) -> None:
    from orchestration import modele

    resoudre = modele.ModeleEdt.resoudre

    def sans_solution(self: Any, arret_demande: Any = None) -> Any:
        solver, _ = resoudre(self)
        return solver, cp_model.INFEASIBLE

    monkeypatch.setattr(modele.ModeleEdt, "resoudre", sans_solution)
    g1, _, _ = _groupe()

    resultat = _generer([_td_autonome(g1)])

    assert resultat["events"] == []
    # Pas une erreur par TP en plus de celle du TD : elles porteraient le même créneau
    assert [(e["slotId"], e["group"]) for e in resultat["errors"]] == [(1, "BUT1 G1")]


def test_une_evaluation_n_est_jamais_decoupee() -> None:
    g1, _, _ = _groupe()
    evaluation = _td_autonome(g1)
    evaluation.est_evaluation = True

    resultat = _generer([evaluation])

    assert all(e["type"] != "TP" for e in resultat["events"])


# --- Avec la base ----------------------------------------------------------------------------


def _fixture_decoupage(conn: Any, tag: str) -> dict[str, int]:
    """
    L'année de `test_writer`, plus un groupe G1 de deux sous-groupes dans la promotion A, et un
    créneau prévisionnel : un TD en autonomie de 2 h pour G1.
    """
    data = _fixture_year(conn, tag)
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE teachings SET allows_autonomy = true WHERE id = %s", (data["teachingId"],)
        )
        cur.execute(
            "INSERT INTO groups (promotion_id, name, created_at, updated_at)"
            " VALUES (%s, 'G1', now(), now()) RETURNING id",
            (data["promotionA"],),
        )
        data["groupId"] = cur.fetchone()["id"]
        for nom in ("G1A", "G1B"):
            cur.execute(
                "INSERT INTO subgroups (group_id, name, students_count, created_at, updated_at)"
                " VALUES (%s, %s, 14, now(), now()) RETURNING id",
                (data["groupId"], nom),
            )
            data[nom] = cur.fetchone()["id"]
        cur.execute(
            """
            INSERT INTO slots (week_id, teaching_id, course_type, duration_minutes, group_id,
                               is_autonomous, created_at, updated_at)
            VALUES (%s, %s, 'TD', 120, %s, true, now(), now()) RETURNING id
            """,
            (data["weekId"], data["teachingId"], data["groupId"]),
        )
        data["slotId"] = cur.fetchone()["id"]
    return data


def _tp(
    conn: Any,
    data: dict[str, int],
    sous_groupe: str,
    premier: bool,
    pose: str | None,
    locked: bool = False,
) -> int:
    """
    Un TP du découpage, comme l'écrit `splitToTp` : le premier garde le créneau du TD, les autres
    n'en ont pas. `pose` : « 08:00 » le lundi avec la salle, ou None (en attente).
    """
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO timetable_entries (week_id, slot_id, teaching_id, course_type, promotion_id,
                                           subgroup_id, weekday, start_time, duration_minutes,
                                           is_autonomous, is_locked, split_from_slot_id,
                                           created_at, updated_at)
            VALUES (%s, %s, %s, 'TP', %s, %s, %s::weekday, %s::time, 120, true, %s, %s, now(), now())
            RETURNING id
            """,
            (
                data["weekId"],
                data["slotId"] if premier else None,
                data["teachingId"],
                data["promotionA"],
                data[sous_groupe],
                "monday" if pose else None,
                pose,
                locked,
                data["slotId"],
            ),
        )
        entry_id = cur.fetchone()["id"]
        if pose:
            cur.execute(
                "INSERT INTO timetable_entry_rooms (timetable_entry_id, room_id) VALUES (%s, %s)",
                (entry_id, data["roomId"]),
            )
    return entry_id


def _entrees(conn: Any, data: dict[str, int]) -> list[dict[str, Any]]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, slot_id, course_type, group_id, subgroup_id, weekday, start_time,"
            " split_from_slot_id FROM timetable_entries"
            " WHERE week_id = %s AND promotion_id = %s ORDER BY id",
            (data["weekId"], data["promotionA"]),
        )
        return list(cur.fetchall())


def _generer_en_base(conn: Any, data: dict[str, int], repartir_de_zero: bool) -> dict[str, Any]:
    """Ce que fait le worker, sans valider la transaction : lecture, résolution, écriture."""
    cours = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=not repartir_de_zero)
    salle = Salle(data["roomId"], f"Salle worker {data['tag']}", 40, 40, 20)
    with contextlib.redirect_stdout(io.StringIO()):
        resultat = do_generation(cours, [salle], [], [], None)
    write_timetable(
        conn,
        data["weekId"],
        data["promotionA"],
        resultat["events"],
        replace=repartir_de_zero,
        unplaced=resultat["errors"],
    )
    return resultat


@pytest.fixture
def decoupage(conn: Any, tag: str) -> dict[str, Any]:
    data: dict[str, Any] = _fixture_decoupage(conn, tag)
    data["tag"] = tag
    return data


def test_en_completant_un_td_casse_a_la_main_n_est_pas_recree(
    conn: Any, decoupage: dict[str, Any]
) -> None:
    data = decoupage
    tp_a = _tp(conn, data, "G1A", premier=True, pose="08:00")
    tp_b = _tp(conn, data, "G1B", premier=False, pose=None)

    cours = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=True)
    # Le TP A occupe sa place pour son sous-groupe seulement ; ni TD ni TP B à placer
    [fixe] = cours
    assert (fixe.type_cours, fixe.groupes[0].id) == (TypeCours.TP, data["G1A"])
    assert (fixe.id_jour, fixe.heure_debut) == (0, "08:00")

    _generer_en_base(conn, data, repartir_de_zero=False)

    entrees = _entrees(conn, data)
    assert [(e["id"], e["course_type"], e["subgroup_id"]) for e in entrees] == [
        (tp_a, "TP", data["G1A"]),
        (tp_b, "TP", data["G1B"]),
    ]
    # Le TP A n'est pas réécrit en TD du groupe, le TP B reste en attente
    assert entrees[0]["group_id"] is None
    assert entrees[1]["weekday"] is None


def test_en_completant_le_premier_tp_en_attente_y_reste(
    conn: Any, decoupage: dict[str, Any]
) -> None:
    data = decoupage
    _tp(conn, data, "G1A", premier=True, pose=None)
    _tp(conn, data, "G1B", premier=False, pose="08:00")

    _generer_en_base(conn, data, repartir_de_zero=False)

    entrees = _entrees(conn, data)
    assert [(e["course_type"], e["subgroup_id"], e["weekday"]) for e in entrees] == [
        ("TP", data["G1A"], None),
        ("TP", data["G1B"], "monday"),
    ]


def test_un_tp_pose_sans_creneau_occupe_son_sous_groupe_et_sa_salle(
    conn: Any, decoupage: dict[str, Any]
) -> None:
    data = decoupage
    _tp(conn, data, "G1A", premier=True, pose=None)
    tp_b = _tp(conn, data, "G1B", premier=False, pose="08:00")

    [fixe] = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=True)

    # Cours fixé : le solveur ne peut rien mettre pour G1B ni dans la salle le lundi de 8 h à 10 h
    assert fixe.id == -tp_b
    assert (fixe.groupes[0].id, fixe.id_jour, fixe.heure_debut, fixe.duree) == (
        data["G1B"],
        0,
        "08:00",
        2.0,
    )
    assert [salle.id for salle in fixe.salles_requises or []] == [data["roomId"]]


def test_un_cours_ajoute_a_la_main_et_pose_occupe_sa_place_en_completant(
    conn: Any, decoupage: dict[str, Any]
) -> None:
    data = decoupage
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO timetable_entries (week_id, teaching_id, course_type, promotion_id,
                                           subgroup_id, weekday, start_time, duration_minutes,
                                           created_at, updated_at)
            VALUES (%s, %s, 'TP', %s, %s, 'tuesday', '10:00', 60, now(), now()) RETURNING id
            """,
            (data["weekId"], data["teachingId"], data["promotionA"], data["G1A"]),
        )
        ajout = cur.fetchone()["id"]

    cours = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=True)
    assert [(c.id, c.id_jour, c.heure_debut) for c in cours if c.id < 0] == [(-ajout, 1, "10:00")]

    # En repartant de zéro, il sera effacé : il n'occupe rien
    cours = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=False)
    assert [c for c in cours if c.id < 0] == []


def test_de_zero_sans_verrou_le_decoupage_est_refait(conn: Any, decoupage: dict[str, Any]) -> None:
    data = decoupage
    _tp(conn, data, "G1A", premier=True, pose="08:00")
    _tp(conn, data, "G1B", premier=False, pose="10:00")

    [td] = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=False)
    assert (td.type_cours, td.groupes[0].id, td.id_jour) == (TypeCours.TD, data["groupId"], None)

    _generer_en_base(conn, data, repartir_de_zero=True)

    # Les anciens TP sont effacés ; la salle de 40 places loge le TD entier
    [entree] = _entrees(conn, data)
    assert (entree["course_type"], entree["group_id"], entree["slot_id"]) == (
        "TD",
        data["groupId"],
        data["slotId"],
    )
    assert entree["split_from_slot_id"] is None


@pytest.mark.parametrize("verrouille", ["A", "B"])
def test_de_zero_un_tp_verrouille_garde_tout_le_decoupage(
    conn: Any, decoupage: dict[str, Any], verrouille: str
) -> None:
    data = decoupage
    tp_a = _tp(conn, data, "G1A", premier=True, pose="08:00", locked=verrouille == "A")
    tp_b = _tp(conn, data, "G1B", premier=False, pose="10:00", locked=verrouille == "B")

    cours = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=False)
    # Les deux TP occupent leur place, le TD n'est pas recréé
    assert sorted((c.groupes[0].id, c.heure_debut) for c in cours) == [
        (data["G1A"], "08:00"),
        (data["G1B"], "10:00"),
    ]
    assert all(c.type_cours == TypeCours.TP for c in cours)

    _generer_en_base(conn, data, repartir_de_zero=True)

    entrees = _entrees(conn, data)
    assert [(e["id"], e["subgroup_id"], str(e["start_time"])[:5]) for e in entrees] == [
        (tp_a, data["G1A"], "08:00"),
        (tp_b, data["G1B"], "10:00"),
    ]


def test_de_zero_un_tp_en_attente_est_garde_avec_son_tp_verrouille(
    conn: Any, decoupage: dict[str, Any]
) -> None:
    data = decoupage
    _tp(conn, data, "G1A", premier=True, pose="08:00", locked=True)
    tp_b = _tp(conn, data, "G1B", premier=False, pose=None)

    _generer_en_base(conn, data, repartir_de_zero=True)

    assert tp_b in [e["id"] for e in _entrees(conn, data)]


def test_le_writer_relie_au_creneau_les_tp_d_un_decoupage_du_solveur(
    conn: Any, decoupage: dict[str, Any]
) -> None:
    data = decoupage
    evenements = [
        {
            "slotId": data["slotId"],
            "dayIndex": 0,
            "startTime": heure,
            "roomIds": [data["roomId"]],
            "teacherIds": [],
            "type": "TP",
            "groupId": data["groupId"],
            "subgroupId": data[sous_groupe],
            "isAutonomous": True,
        }
        for sous_groupe, heure in (("G1A", "08:00"), ("G1B", "10:00"))
    ]

    write_timetable(conn, data["weekId"], data["promotionA"], evenements, replace=True)

    entrees = _entrees(conn, data)
    assert [(e["slot_id"], e["subgroup_id"], e["split_from_slot_id"]) for e in entrees] == [
        (data["slotId"], data["G1A"], data["slotId"]),
        (None, data["G1B"], data["slotId"]),
    ]


def test_le_tp_garde_d_une_promotion_refaite_occupe_toujours_sa_salle(
    conn: Any, decoupage: dict[str, Any]
) -> None:
    data = decoupage
    # La promotion A sera refaite à partir de zéro ; son TP B, gardé avec son TP A verrouillé,
    # reste dans la salle le lundi à 10 h
    _tp(conn, data, "G1A", premier=True, pose="08:00", locked=True)
    _tp(conn, data, "G1B", premier=False, pose="10:00")

    indispos = load_room_unavailabilities(
        conn,
        data["yearId"],
        data["weekId"],
        exclude_promotion_id=data["promotionB"],
        replaced_promotion_ids=[data["promotionA"]],
    )

    lundi = sorted((i.creneau_debut, i.creneau_fin) for i in indispos if i.jour == Jour.LUNDI)
    assert lundi == [("08:00", "10:00"), ("10:00", "12:00")]
