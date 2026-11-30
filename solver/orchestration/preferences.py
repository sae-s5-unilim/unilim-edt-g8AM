"""Préférences : ce qui est souhaitable sans être obligatoire, traduit en pénalités dans l'objectif."""

from __future__ import annotations

import contextlib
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
# Découper un TD en autonomie en deux TP consomme plus de salles : on ne le fait que si cela
# permet de placer un cours bloqué ou d'éviter des pénalités importantes (tardif, trous...).
POIDS_SPLIT_AUTONOMIE = 60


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
    termes: list[Any] = []
    for id_cours, vars_list in enumerate(modele.course_assignments):
        if id_cours in fixed_course_ids or id_cours in modele.virtual_split_ids:
            continue
        if id_cours in modele.split_groups:
            split_var = modele.split_vars[id_cours]
            non_place_td = (1 - split_var) - (sum(vars_list) if vars_list else 0)
            non_place_subs = [
                split_var
                - (sum(modele.course_assignments[sid]) if modele.course_assignments[sid] else 0)
                for sid in modele.split_groups[id_cours]
            ]
            termes.append(non_place_td + sum(non_place_subs))
            continue
        if vars_list:
            termes.append(1 - sum(vars_list))
    return termes


def construire_objectif(
    modele: ModeleEdt,
    options: Options,
    cm_futurs: set[int] | None = None,
) -> None:
    print("Ajout des préférences...")
    if options.pref_courses_morning:
        print("- Privilégier le placement le matin")
    if options.pref_17_19h:
        print("- Éviter les cours tardifs (17h30-19h30)")
    if options.pref_group_courses:
        print("- Grouper les cours d'une même journée")
    if options.pref_thursday_afternoon:
        print("- Pas de cours le jeudi après-midi")
    if options.pref_cm_morning:
        print("- Favoriser les CM le matin")
    if options.pref_teacher_same_room:
        print("- Même salle pour un enseignant (cours consécutifs)")
    if options.pref_group_same_room:
        print("- Même salle pour un groupe (cours consécutifs)")
    if options.pref_same_as_previous_week:
        print("- Mêmes créneaux que la semaine précédente")
    tolerance_info = (
        f" (tolérance : {options.trou_tolere_creneaux * 30} min)"
        if options.trou_tolere_creneaux > 0
        else ""
    )
    if options.pref_eviter_trous:
        print(f"- Éviter les trous dans la journée pour les groupes{tolerance_info}")
    if options.pref_eviter_trous_enseignant:
        print(f"- Éviter les trous dans la journée pour les enseignants{tolerance_info}")
    if options.pref_cm_before_td_tp:
        print("- Placer les CM avant les TD et TP d'une même ressource")
    if options.pref_teacher_few_days:
        print("- Regrouper les cours des enseignants sur peu de jours")
    if est_limite_cm_jour_active(options):
        print(
            f"- Répartir les CM sur la semaine (au plus {options.cm_max_creneaux_par_jour / 2:g} h par jour)"
        )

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
        + POIDS_SPLIT_AUTONOMIE * sum(p.split_autonomie)
    )


def calculer_scores_preferences(
    modele: ModeleEdt,
    solver: cp_model.CpSolver,
    options: Options,
) -> dict[str, dict[str, Any]]:
    """Calcule pour chaque préférence active le score de pénalité et le nombre d'occurrences."""
    p = modele.penalites
    scores: dict[str, dict[str, Any]] = {}

    def val_sum(var_list: list[Any]) -> int:
        if not var_list:
            return 0
        total = 0
        for v in var_list:
            with contextlib.suppress(Exception):
                total += int(solver.Value(v))
        return total

    if options.pref_17_19h:
        count = val_sum(p.tardifs)
        scores["USE_PREF_17_19H"] = {
            "name": "Éviter les cours tardifs (17h30-19h30)",
            "score": count * POIDS_TARDIFS,
            "count": count,
            "unit": "créneau(x) tardif(s)",
        }

    if est_eviter_trous_active(options):
        count = val_sum(p.trous_groupes)
        scores["USE_PREF_EVITER_TROUS"] = {
            "name": "Éviter les trous pour les groupes",
            "score": count * POIDS_TROUS_GROUPE,
            "count": count,
            "unit": "créneau(x) de trou",
        }

    if est_stabilite_active(options):
        count = val_sum(p.changement_salle_enseignant)
        scores["USE_PREF_TEACHER_SAME_ROOM"] = {
            "name": "Même salle pour un enseignant",
            "score": count * POIDS_CHANGEMENT_SALLE_ENSEIGNANT,
            "count": count,
            "unit": "changement(s) de salle",
        }

    if est_stabilite_groupe_active(options):
        count = val_sum(p.changement_salle_groupe)
        scores["USE_PREF_GROUP_SAME_ROOM"] = {
            "name": "Même salle pour un groupe",
            "score": count * POIDS_CHANGEMENT_SALLE_GROUPE,
            "count": count,
            "unit": "changement(s) de salle",
        }

    if options.pref_thursday_afternoon:
        count = val_sum(p.jeudi_aprem)
        scores["USE_PREF_THURSDAY_AFTERNOON"] = {
            "name": "Pas de cours le jeudi après-midi",
            "score": count * POIDS_JEUDI_APREM,
            "count": count,
            "unit": "cours le jeudi après-midi",
        }

    if options.pref_cm_morning:
        count = val_sum(p.cm_matin)
        scores["USE_PREF_CM_MORNING"] = {
            "name": "Favoriser les CM le matin",
            "score": count * POIDS_CM_MATIN,
            "count": count,
            "unit": "CM l'après-midi",
        }

    if options.pref_courses_morning:
        count = val_sum(p.debut)
        scores["USE_PREF_COURSES_MORNING"] = {
            "name": "Privilégier le placement le matin",
            "score": count * POIDS_DEBUT,
            "count": count,
            "unit": "créneau(x) après-midi",
        }

    if options.pref_group_courses and p.trous:
        count = val_sum(p.trous)
        scores["USE_PREF_GROUP_COURSES"] = {
            "name": "Grouper les cours d'une même journée",
            "score": count * POIDS_TROUS,
            "count": count,
            "unit": "rupture(s) de cours",
        }

    if options.pref_same_as_previous_week and p.regularite:
        count = val_sum(p.regularite)
        scores["USE_PREF_SAME_AS_PREVIOUS_WEEK"] = {
            "name": "Mêmes créneaux que semaine précédente",
            "score": count * POIDS_SEMAINE_PRECEDENTE,
            "count": count,
            "unit": "différence(s)",
        }

    if options.pref_cm_before_td_tp:
        count = val_sum(p.cm_avant_td_tp)
        scores["USE_PREF_CM_BEFORE_TD_TP"] = {
            "name": "CM avant TD et TP",
            "score": count * POIDS_ORDRE_CM_TD_TP,
            "count": count,
            "unit": "inversion(s) CM / TD-TP",
        }

    if est_limite_cm_jour_active(options):
        count = val_sum(p.cm_exces_jour)
        scores["USE_PREF_CM_DAILY_LIMIT"] = {
            "name": "Répartir les CM sur la semaine",
            "score": count * POIDS_CM_JOUR_EXCEDENT,
            "count": count,
            "unit": "créneau(x) de CM au-delà de la limite",
        }

    if p.amphi:
        count = val_sum(p.amphi)
        scores["PREF_NON_AMPHI"] = {
            "name": "Éviter l'amphithéâtre quand possible",
            "score": count * POIDS_PREFERENCE_NON_AMPHI,
            "count": count,
            "unit": "cours en amphi",
        }

    if p.surplus_capacite:
        score = val_sum(p.surplus_capacite)
        scores["PREF_SURPLUS_SALLES"] = {
            "name": "Optimisation des salles (places excédentaires)",
            "score": score,
            "count": score,
            "unit": "sièges inutilisés",
        }

    if p.capacite_examen_insuffisante:
        count = val_sum(p.capacite_examen_insuffisante)
        scores["PREF_CAPACITE_EXAMEN"] = {
            "name": "Capacité examen des salles d'évaluation",
            "score": count * POIDS_CAPACITE_EXAMEN_INSUFFISANTE,
            "count": count,
            "unit": "place(s) manquante(s) en condition examen",
        }

    if p.repartition_evaluation:
        count = val_sum(p.repartition_evaluation)
        scores["PREF_REPARTITION_EVALUATION"] = {
            "name": "Évaluations réparties sur deux salles",
            "score": count * POIDS_REPARTITION_EVALUATION,
            "count": count,
            "unit": "évaluation(s) répartie(s)",
        }

    return scores
