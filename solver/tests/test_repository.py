"""
Conversion des disponibilités saisies en indisponibilités, telles que le solveur les attend.

La base garde la saisie telle quelle : « disponible de 8 h à 12 h » ou « indisponible de 14 h
à 16 h ». Le solveur, lui, ne connaît que l'indisponibilité.
"""

from __future__ import annotations

from typing import Any

from repository import _to_unavailable_ranges, load_courses
from test_writer import _entree, _fixture_year, _slot


def row(key: str, weekday: str, kind: str, start: str, end: str, nature: str = "STRICT") -> dict:
    return {
        "key": key,
        "weekday": weekday,
        "kind": kind,
        "start_time": start,
        "end_time": end,
        "nature": nature,
    }


def test_une_plage_indisponible_est_reprise_telle_quelle() -> None:
    result = _to_unavailable_ranges([row("JL", "monday", "unavailable", "14:00", "16:00")])
    assert result == {("JL", "monday"): [("14:00", "16:00", "STRICT")]}


def test_une_plage_disponible_rend_indisponible_tout_le_reste_du_jour() -> None:
    result = _to_unavailable_ranges([row("JL", "tuesday", "available", "08:00", "12:00")])
    assert result == {("JL", "tuesday"): [("12:00", "19:30", "STRICT")]}


def test_deux_plages_disponibles_laissent_le_trou_du_milieu() -> None:
    result = _to_unavailable_ranges(
        [
            row("JL", "wednesday", "available", "08:00", "10:00"),
            row("JL", "wednesday", "available", "14:00", "19:30"),
        ]
    )
    assert result == {("JL", "wednesday"): [("10:00", "14:00", "STRICT")]}


def test_deux_plages_disponibles_adjacentes_sont_une_seule_plage() -> None:
    result = _to_unavailable_ranges(
        [
            row("JL", "wednesday", "available", "08:00", "10:00"),
            row("JL", "wednesday", "available", "10:00", "12:00"),
        ]
    )
    assert result == {("JL", "wednesday"): [("12:00", "19:30", "STRICT")]}


def test_une_disponibilite_qui_ne_couvre_pas_le_debut_de_journee() -> None:
    result = _to_unavailable_ranges([row("JL", "thursday", "available", "10:00", "19:30")])
    assert result == {("JL", "thursday"): [("08:00", "10:00", "STRICT")]}


def test_les_deux_natures_se_cumulent() -> None:
    result = _to_unavailable_ranges(
        [
            row("JL", "friday", "available", "08:00", "19:30"),
            row("JL", "friday", "unavailable", "12:00", "13:00"),
        ]
    )
    # Disponible toute la journée : aucun trou à ajouter, seule l'indisponibilité compte.
    assert result == {("JL", "friday"): [("12:00", "13:00", "STRICT")]}


def test_chaque_personne_et_chaque_jour_sont_traites_separement() -> None:
    result = _to_unavailable_ranges(
        [
            row("JL", "monday", "available", "08:00", "12:00"),
            row("CO", "monday", "unavailable", "08:00", "09:00"),
        ]
    )
    assert result[("JL", "monday")] == [("12:00", "19:30", "STRICT")]
    assert result[("CO", "monday")] == [("08:00", "09:00", "STRICT")]


def test_les_secondes_des_colonnes_time_sont_retirees() -> None:
    result = _to_unavailable_ranges([row("JL", "monday", "unavailable", "14:00:00", "16:00:00")])
    assert result == {("JL", "monday"): [("14:00", "16:00", "STRICT")]}


def test_la_nature_flexible_est_preservee() -> None:
    result = _to_unavailable_ranges(
        [
            row("JL", "monday", "unavailable", "14:00", "16:00", nature="flexible"),
            row("JL", "tuesday", "available", "08:00", "12:00", nature="flexible"),
        ]
    )
    assert result[("JL", "monday")] == [("14:00", "16:00", "FLEXIBLE")]
    assert result[("JL", "tuesday")] == [("12:00", "19:30", "FLEXIBLE")]


def test_un_cours_verrouille_reste_en_place_meme_en_repartant_de_zero(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    _entree(conn, data, slot_id, locked=True)

    [cours] = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=False)

    # Son jour, son heure, sa durée (1 h 30, et non les 2 h du prévisionnel) et sa salle réelle.
    assert (cours.id_jour, cours.heure_debut, cours.duree) == (0, "08:00", 1.5)
    assert [salle.id for salle in cours.salles_requises or []] == [data["roomId"]]


def test_un_cours_place_non_verrouille_est_replace_en_repartant_de_zero(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    _entree(conn, data, slot_id, locked=False)

    [cours] = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=False)

    assert cours.id_jour is None
    assert cours.heure_debut is None


def test_completer_l_existant_garde_les_choix_reels_d_un_cours_place(conn: Any, tag: str) -> None:
    data = _fixture_year(conn, tag)
    slot_id = _slot(conn, data["weekId"], data["teachingId"], data["promotionA"])
    _entree(conn, data, slot_id, locked=False)

    [cours] = load_courses(conn, data["weekId"], data["promotionA"], keep_placed=True)

    # Pas les 2 h ni les salles possibles du prévisionnel : la durée et la salle du cours placé.
    assert (cours.id_jour, cours.heure_debut, cours.duree) == (0, "08:00", 1.5)
    assert [salle.id for salle in cours.salles_requises or []] == [data["roomId"]]


def test_tp_requiert_des_ordinateurs_par_defaut() -> None:
    from repository import _requires_computers

    assert _requires_computers({"course_type": "TP"}) is True
    assert _requires_computers({"course_type": "TD"}) is False
    assert _requires_computers({"course_type": "CM"}) is False


def test_tp_peut_desactiver_besoin_ordinateurs() -> None:
    from repository import _requires_computers

    row = {"course_type": "TP", "tp_requires_computers": False}
    assert _requires_computers(row) is False


def test_cm_ou_td_peut_activer_besoin_ordinateurs() -> None:
    from repository import _requires_computers

    row_td = {"course_type": "TD", "td_requires_computers": True}
    assert _requires_computers(row_td) is True

    row_cm = {"course_type": "CM", "cm_requires_computers": True}
    assert _requires_computers(row_cm) is True

