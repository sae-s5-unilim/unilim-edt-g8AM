"""Préférences : ce qui est souhaitable sans être obligatoire, traduit en pénalités dans l'objectif."""

from __future__ import annotations

import contextlib
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from ortools.sat.python import cp_model

from models.cours import Cours
from optimisation.equilibre_groupes import ajouter_penalites_equilibre_groupes
from optimisation.eviter_trous import (
    POIDS_TROUS_GROUPE,
    ajouter_penalites_eviter_trous,
    ajouter_penalites_eviter_trous_enseignant,
    est_eviter_trous_active,
)
from optimisation.limite_cm_jour import (
    POIDS_CM_JOUR_EXCEDENT,
    ajouter_penalites_limite_cm_jour,
    est_limite_cm_jour_active,
)
from optimisation.ordre_cm_td_tp import POIDS_ORDRE_CM_TD_TP, ajouter_penalites_ordre_cm_td_tp
from optimisation.regrouper_jours_enseignant import ajouter_penalites_jours_presence
from orchestration.grille import (
    CRANEAUX_COUNT,
    ID_JEUDI,
    INDICES_APREM,
    INDICES_DEBUT,
    INDICES_MATIN,
    INDICES_TARDIFS,
)
from orchestration.modele import ModeleEdt, Penalites
from orchestration.options import Options
from salles.optimisation import (
    POIDS_CAPACITE_EXAMEN_INSUFFISANTE,
    POIDS_PREFERENCE_NON_AMPHI,
    POIDS_REPARTITION_EVALUATION,
)
from salles.stabilite_enseignant import (
    POIDS_CHANGEMENT_SALLE_ENSEIGNANT,
    ajouter_penalites_stabilite_enseignant,
    est_stabilite_active,
)
from salles.stabilite_groupe import (
    POIDS_CHANGEMENT_SALLE_GROUPE,
    ajouter_penalites_stabilite_groupe,
    est_stabilite_groupe_active,
)

########################
# Poids de chaque pénalité dans l'objectif. Négatif : la situation est récompensée.
########################
# Un cours non placé coûte plus que toutes les autres pénalités qu'il pourrait recevoir une fois
# placé (au pire quelques centaines de points) : le solveur place tout ce qui peut l'être (#220).
POIDS_COURS_NON_PLACE = 10_000
# Pause déjeuner sacrifiée (#232) : seulement quand des cours déjà placés ne laissent pas le choix.
# Plus forte qu'un cours non placé : le solveur laisse un cours en attente plutôt que de la sacrifier.
POIDS_PAUSE_SACRIFIEE = 20_000
# Par créneau (30 min) de cours dans la pause habituelle (1 h 30 depuis le début de la fenêtre, soit
# 12:00-13:30 par défaut ; #232), du lundi au vendredi : l'entamer
# reste possible (un cours long n'a parfois pas d'autre place) mais en dernier recours, donc plus
# cher que les préférences courantes (tardifs 100, plage souhaitée 50, jeudi 8…), moins que
# l'autonomie de secours (500) et bien moins qu'un cours non placé.
POIDS_PAUSE_ENTAMEE = 200
POIDS_TARDIFS = 100
POIDS_DEBUT = -5
POIDS_TROUS = 3
POIDS_JUMELAGE = 100
POIDS_JEUDI_APREM = 8
POIDS_CM_MATIN = -10
# Plage souhaitée (indisponibilité de nature FLEXIBLE) : évitée si possible. Poids fixe, non réglable.
POIDS_INDISPO_SOUHAITEE = 50
# Créneau préféré d'un enseignant (kind PREFERRED) : favorisé par demi-heure sans être imposé.
POIDS_CRENEAU_PREFERE = -15
# Préférence légère : un cours déplacé par rapport à la semaine précédente coûte autant qu'une
# place vide dans une salle ; elle départage deux placements équivalents, sans l'emporter sur
# le jeudi après-midi libre (8) ou la fin de journée (100).
POIDS_SEMAINE_PRECEDENTE = 1
# Un cours placé en autonomie alors qu'il avait un enseignant : l'enseignant reste prioritaire, le
# repli ne sert que s'il ne peut pas faire le cours. Plus lourd que toutes les préférences d'un
# cours (sinon l'autonomie servirait à éviter un jeudi après-midi), bien moins qu'un cours non placé.
POIDS_AUTONOMIE_DE_SECOURS = 500


def collecter_penalites(
    penalites: Penalites,
    var: Any,
    cours_item: Cours,
    id_jour: int,
    start_idx: int,
    slot_range: range,
    options: Options,
) -> None:
    """Range un départ possible dans les préférences qu'il touche."""
    if options.pref_courses_morning and start_idx in INDICES_DEBUT:
        penalites.debut.append(var)
    if options.pref_17_19h:
        nb_tardifs = sum(1 for slot in slot_range if slot in INDICES_TARDIFS)
        if nb_tardifs > 0:
            penalites.tardifs.append(nb_tardifs * var)
    if options.pref_thursday_afternoon and id_jour == ID_JEUDI and start_idx in INDICES_APREM:
        penalites.jeudi_aprem.append(var)
    if options.pref_cm_morning and cours_item.type == "CM" and start_idx in INDICES_MATIN:
        penalites.cm_matin.append(var)


def ajouter_penalites_trous(modele: ModeleEdt, options: Options) -> None:
    """« Grouper les cours » : pénalise un départ qui n'a pas de voisin juste après lui."""
    if not options.pref_group_courses:
        return
    for (course_id, day_idx, start_idx), vars_list in modele.course_day_start_map.items():
        if (
            start_idx + 1 < CRANEAUX_COUNT
            and (course_id, day_idx, start_idx + 1) not in modele.course_day_start_map
        ):
            modele.penalites.trous.extend(vars_list)


def cours_non_places(modele: ModeleEdt) -> list[Any]:
    """Pour chaque cours à placer : 1 - (somme de ses départs), qui vaut 1 s'il n'est pas placé."""
    fixed_course_ids = modele.fixed_course_ids
    return [
        1 - sum(vars_list)
        for id_cours, vars_list in enumerate(modele.course_assignments)
        if id_cours not in fixed_course_ids and vars_list
    ]


def _annoncer_preferences(options: Options) -> None:
    """Journal du worker : les préférences actives de la demande."""
    annonces = (
        (options.pref_courses_morning, "Privilégier le placement le matin"),
        (options.pref_17_19h, "Éviter les cours tardifs (17h30-19h30)"),
        (options.pref_group_courses, "Grouper les cours d'une même journée"),
        (options.pref_thursday_afternoon, "Pas de cours le jeudi après-midi"),
        (options.pref_cm_morning, "Favoriser les CM le matin"),
        (options.pref_teacher_same_room, "Même salle pour un enseignant (cours consécutifs)"),
        (options.pref_group_same_room, "Même salle pour un groupe (cours consécutifs)"),
        (options.pref_same_as_previous_week, "Mêmes créneaux que la semaine précédente"),
        (options.pref_eviter_trous, "Éviter les trous dans la journée pour les groupes"),
        (
            options.pref_eviter_trous_enseignant,
            "Éviter les trous dans la journée pour les enseignants",
        ),
        (options.pref_cm_before_td_tp, "Placer les CM avant les TD et TP d'une même ressource"),
        (options.pref_teacher_few_days, "Regrouper les cours des enseignants sur peu de jours"),
        (
            est_limite_cm_jour_active(options),
            f"Répartir les CM sur la semaine (au plus {options.cm_max_creneaux_par_jour / 2:g} h par jour)",
        ),
    )
    for active, libelle in annonces:
        if active:
            print(f"- {libelle}")


def construire_objectif(
    modele: ModeleEdt,
    options: Options,
    cm_futurs: set[int] | None = None,
) -> None:
    print("Ajout des préférences...")
    _annoncer_preferences(options)

    ajouter_penalites_stabilite_enseignant(modele, options)
    ajouter_penalites_stabilite_groupe(modele, options)
    ajouter_penalites_eviter_trous(modele, options)
    ajouter_penalites_eviter_trous_enseignant(modele, options)
    ajouter_penalites_ordre_cm_td_tp(modele, options, cm_futurs)
    ajouter_penalites_jours_presence(modele, options)
    ajouter_penalites_equilibre_groupes(modele)
    ajouter_penalites_limite_cm_jour(modele, options)

    if modele.penalites.indispo_souhaitee:
        print("- Éviter les plages souhaitées (indisponibilités flexibles)")
    if modele.penalites.creneau_prefere_enseignant:
        print("- Favoriser les créneaux souhaités par les enseignants")

    p = modele.penalites
    modele.model.Minimize(
        POIDS_COURS_NON_PLACE * sum(cours_non_places(modele))
        + POIDS_PAUSE_SACRIFIEE * sum(p.pause_sacrifiee)
        + POIDS_PAUSE_ENTAMEE * sum(p.pause_entamee)
        + POIDS_JUMELAGE * sum(p.jumelage)
        + POIDS_PREFERENCE_NON_AMPHI * sum(p.amphi)
        + sum(p.surplus_capacite)
        + POIDS_CAPACITE_EXAMEN_INSUFFISANTE * sum(p.capacite_examen_insuffisante)
        + POIDS_REPARTITION_EVALUATION * sum(p.repartition_evaluation)
        + POIDS_CHANGEMENT_SALLE_ENSEIGNANT * sum(p.changement_salle_enseignant)
        + POIDS_CHANGEMENT_SALLE_GROUPE * sum(p.changement_salle_groupe)
        + POIDS_TROUS_GROUPE * sum(p.trous_groupes)
        + POIDS_ORDRE_CM_TD_TP * sum(p.cm_avant_td_tp)
        + POIDS_TARDIFS * sum(p.tardifs)
        + POIDS_DEBUT * sum(p.debut)
        + POIDS_TROUS * sum(p.trous)
        + POIDS_JEUDI_APREM * sum(p.jeudi_aprem)
        + POIDS_CM_MATIN * sum(p.cm_matin)
        + POIDS_INDISPO_SOUHAITEE * sum(p.indispo_souhaitee)
        + POIDS_CRENEAU_PREFERE * sum(p.creneau_prefere_enseignant)
        + POIDS_SEMAINE_PRECEDENTE * sum(p.regularite)
        + sum(p.jours_presence_enseignant)
        + sum(p.trous_enseignants)
        + sum(p.equilibre_groupes)
        + POIDS_CM_JOUR_EXCEDENT * sum(p.cm_exces_jour)
        + POIDS_AUTONOMIE_DE_SECOURS * sum(p.autonomie)
    )


@dataclass(frozen=True)
class _Score:
    """Comment une préférence apparaît dans le bilan : nom, unité, poids et variables comptées."""

    cle: str
    nom: str
    unite: str
    poids: int
    variables: Callable[[Penalites], list[Any]]
    # Préférence active ; certaines n'apparaissent que si elles ont des variables
    active: Callable[[Options, Penalites], bool]


_SCORES: tuple[_Score, ...] = (
    _Score(
        "USE_PREF_17_19H",
        "Éviter les cours tardifs (17h30-19h30)",
        "créneau(x) tardif(s)",
        POIDS_TARDIFS,
        lambda p: p.tardifs,
        lambda o, _: o.pref_17_19h,
    ),
    _Score(
        "USE_PREF_EVITER_TROUS",
        "Éviter les trous pour les groupes",
        "créneau(x) de trou",
        POIDS_TROUS_GROUPE,
        lambda p: p.trous_groupes,
        lambda o, _: est_eviter_trous_active(o),
    ),
    _Score(
        "USE_PREF_TEACHER_SAME_ROOM",
        "Même salle pour un enseignant",
        "changement(s) de salle",
        POIDS_CHANGEMENT_SALLE_ENSEIGNANT,
        lambda p: p.changement_salle_enseignant,
        lambda o, _: est_stabilite_active(o),
    ),
    _Score(
        "USE_PREF_GROUP_SAME_ROOM",
        "Même salle pour un groupe",
        "changement(s) de salle",
        POIDS_CHANGEMENT_SALLE_GROUPE,
        lambda p: p.changement_salle_groupe,
        lambda o, _: est_stabilite_groupe_active(o),
    ),
    _Score(
        "USE_PREF_THURSDAY_AFTERNOON",
        "Pas de cours le jeudi après-midi",
        "cours le jeudi après-midi",
        POIDS_JEUDI_APREM,
        lambda p: p.jeudi_aprem,
        lambda o, _: o.pref_thursday_afternoon,
    ),
    _Score(
        "USE_PREF_CM_MORNING",
        "Favoriser les CM le matin",
        "CM l'après-midi",
        POIDS_CM_MATIN,
        lambda p: p.cm_matin,
        lambda o, _: o.pref_cm_morning,
    ),
    _Score(
        "USE_PREF_COURSES_MORNING",
        "Privilégier le placement le matin",
        "créneau(x) après-midi",
        POIDS_DEBUT,
        lambda p: p.debut,
        lambda o, _: o.pref_courses_morning,
    ),
    _Score(
        "USE_PREF_GROUP_COURSES",
        "Grouper les cours d'une même journée",
        "rupture(s) de cours",
        POIDS_TROUS,
        lambda p: p.trous,
        lambda o, p: o.pref_group_courses and bool(p.trous),
    ),
    _Score(
        "USE_PREF_SAME_AS_PREVIOUS_WEEK",
        "Mêmes créneaux que semaine précédente",
        "différence(s)",
        POIDS_SEMAINE_PRECEDENTE,
        lambda p: p.regularite,
        lambda o, p: o.pref_same_as_previous_week and bool(p.regularite),
    ),
    _Score(
        "USE_PREF_CM_BEFORE_TD_TP",
        "CM avant TD et TP",
        "inversion(s) CM / TD-TP",
        POIDS_ORDRE_CM_TD_TP,
        lambda p: p.cm_avant_td_tp,
        lambda o, _: o.pref_cm_before_td_tp,
    ),
    _Score(
        "USE_PREF_CM_DAILY_LIMIT",
        "Répartir les CM sur la semaine",
        "créneau(x) de CM au-delà de la limite",
        POIDS_CM_JOUR_EXCEDENT,
        lambda p: p.cm_exces_jour,
        lambda o, _: est_limite_cm_jour_active(o),
    ),
    _Score(
        "PREF_NON_AMPHI",
        "Éviter l'amphithéâtre quand possible",
        "cours en amphi",
        POIDS_PREFERENCE_NON_AMPHI,
        lambda p: p.amphi,
        lambda _, p: bool(p.amphi),
    ),
    # Les termes portent déjà le nombre de places en trop : le score est ce nombre
    _Score(
        "PREF_SURPLUS_SALLES",
        "Optimisation des salles (places excédentaires)",
        "sièges inutilisés",
        1,
        lambda p: p.surplus_capacite,
        lambda _, p: bool(p.surplus_capacite),
    ),
    _Score(
        "PREF_CAPACITE_EXAMEN",
        "Capacité examen des salles d'évaluation",
        "place(s) manquante(s) en condition examen",
        POIDS_CAPACITE_EXAMEN_INSUFFISANTE,
        lambda p: p.capacite_examen_insuffisante,
        lambda _, p: bool(p.capacite_examen_insuffisante),
    ),
    _Score(
        "PREF_REPARTITION_EVALUATION",
        "Évaluations réparties sur deux salles",
        "évaluation(s) répartie(s)",
        POIDS_REPARTITION_EVALUATION,
        lambda p: p.repartition_evaluation,
        lambda _, p: bool(p.repartition_evaluation),
    ),
)


def _valeur_totale(solver: cp_model.CpSolver, var_list: list[Any]) -> int:
    """Somme des valeurs dans la solution ; un terme illisible compte pour 0."""
    total = 0
    for v in var_list:
        with contextlib.suppress(Exception):
            total += int(solver.Value(v))
    return total


def calculer_scores_preferences(
    modele: ModeleEdt,
    solver: cp_model.CpSolver,
    options: Options,
) -> dict[str, dict[str, Any]]:
    """Calcule pour chaque préférence active le score de pénalité et le nombre d'occurrences."""
    p = modele.penalites
    scores: dict[str, dict[str, Any]] = {}
    for score in _SCORES:
        if not score.active(options, p):
            continue
        count = _valeur_totale(solver, score.variables(p))
        scores[score.cle] = {
            "name": score.nom,
            "score": count * score.poids,
            "count": count,
            "unit": score.unite,
        }
    return scores
