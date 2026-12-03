"""
Règles strictes posées sur les variables de départ.

Toujours appliquées : une seule affectation par cours, pas de chevauchement de salle, d'enseignant
ou de groupe. Réglable : le volume horaire hebdomadaire des enseignants.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from ortools.sat.python import cp_model

from models.jours import Jour
from orchestration.grille import HORAIRE_TO_INDEX, duree_en_creneaux, jours
from orchestration.modele import ModeleEdt, Occupation
from orchestration.options import Options

# Les limites de chaque enseignant (heures par semaine et par jour, cours d'affilée) viennent de sa
# catégorie de personnel, lue en base avec lui (`Enseignant.plafond_semaine`, `plafond_jour`,
# `max_consecutifs`) ; sans catégorie, les valeurs par défaut de `models/enseignant.py`.


def ajouter_contraintes(modele: ModeleEdt, options: Options) -> None:
    afficher_variables_par_cours(modele)
    print("Ajout des contraintes...")
    un_placement_par_cours(modele)
    pas_de_chevauchement(modele.room_time_usage, modele)
    pas_de_chevauchement(modele.teacher_time_usage, modele)
    pas_de_chevauchement(modele.group_time_usage, modele)
    pause_dejeuner(modele, modele.group_time_usage)
    pause_dejeuner(modele, modele.teacher_time_usage)
    if options.constraint_teacher_hours_limit:
        limite_heures_enseignants(modele)
    if options.constraint_teacher_daily_hours_limit:
        limite_heures_quotidiennes_enseignants(modele)
    if options.constraint_teacher_consecutive_limit:
        limite_cours_consecutifs_enseignants(modele)


def afficher_variables_par_cours(modele: ModeleEdt) -> None:
    """Trace de mise au point : un cours sans aucune variable ne pourra pas être placé."""
    fixed_course_ids = modele.fixed_course_ids
    for id_cours, vars_list in enumerate(modele.course_assignments):
        if id_cours not in fixed_course_ids:
            c = modele.cours[id_cours]
            if len(vars_list) == 0:
                print(
                    f"ATTENTION: Cours {c.id} ({c.code} - {c.nom_groupe}) n'a AUCUNE variable de décision créée!"
                )
            else:
                print(f"Cours {c.id} ({c.code} - {c.nom_groupe}): {len(vars_list)} variables")


def un_placement_par_cours(modele: ModeleEdt) -> None:
    """
    Chaque cours à placer prend au plus un de ses départs possibles. Ne pas le placer est permis,
    mais coûte cher dans l'objectif (#220) : un cours impossible n'empêche plus de placer les autres.

    Un TD en autonomie qui peut être découpé (`planning.autonomie.peut_etre_coupe_en_tp`) est placé
    entier, ou découpé avec **tous** ses TP placés : jamais un TP sur deux, sinon le TP non placé
    disparaîtrait (il n'a pas de créneau prévisionnel à lui pour être remis en attente).
    """
    fixed_course_ids = modele.fixed_course_ids
    for id_cours, vars_list in enumerate(modele.course_assignments):
        # Ignorer les cours déjà placés (leur liste est vide)
        if id_cours in fixed_course_ids:
            continue
        if id_cours in modele.split_groups:
            split_var = modele.model.NewBoolVar(f"split_td_tp_{id_cours}")
            modele.split_vars[id_cours] = split_var
            modele.penalites.split_autonomie.append(split_var)
            if vars_list:
                modele.model.Add(sum(vars_list) <= 1 - split_var)
            for sid in modele.split_groups[id_cours]:
                sub_vars = modele.course_assignments[sid]
                if sub_vars:
                    # Découpé : chaque TP est placé une fois ; sinon aucun ne l'est
                    modele.model.Add(sum(sub_vars) == split_var)
                else:
                    modele.model.Add(split_var == 0)
            continue
        if id_cours in modele.virtual_split_ids:
            continue
        if len(vars_list) > 0:
            modele.model.Add(sum(vars_list) <= 1)
        else:
            # Cours sans variables = impossible à placer, on le signale
            c = modele.cours[id_cours]
            print(f"Cours {c.id} ({c.code}) ignoré car aucune variable possible")


def pas_de_chevauchement(occupation: Occupation, modele: ModeleEdt) -> None:
    """Une salle, un enseignant ou un groupe porte au plus un cours par créneau."""
    for slot_lists in occupation.values():
        for vars_in_slot in slot_lists:
            if len(vars_in_slot) > 1:
                modele.model.Add(sum(vars_in_slot) <= 1)


def pause_dejeuner(modele: ModeleEdt, occupation: Occupation) -> None:
    """
    Pause déjeuner de l'année (#232), du lundi au vendredi : chaque groupe (ou chaque enseignant,
    selon l'occupation) garde au moins `pause_creneaux` créneaux libres d'affilée dans la fenêtre
    `pause_indices`.

    Une variable par position possible de la pause dans la fenêtre : si elle vaut 1, aucun cours
    n'occupe les créneaux de cette position. Au moins une position doit être retenue. Si des cours
    déjà placés empêchent toute pause, une variable « pause sacrifiée » prend le relais, avec une
    pénalité plus forte qu'un cours non placé : le solveur ne la choisit que s'il n'a pas le choix,
    et la génération ne devient jamais impossible pour autant.
    """
    fenetre = sorted(modele.pause_indices)
    k = modele.pause_creneaux
    positions = [
        fenetre[i : i + k]
        for i in range(len(fenetre) - k + 1)
        if fenetre[i + k - 1] - fenetre[i] == k - 1
    ]
    model = modele.model
    for (entite, id_jour), slot_vars in occupation.items():
        if jours[id_jour] == Jour.SAMEDI:
            continue
        if not any(slot_vars[t] for t in fenetre):
            continue
        libres = []
        for position in positions:
            libre = model.NewBoolVar(f"pause_{entite}_{id_jour}_{position[0]}")
            for t in position:
                for var in slot_vars[t]:
                    model.Add(var == 0).OnlyEnforceIf(libre)
            libres.append(libre)
        sacrifiee = model.NewBoolVar(f"pause_sacrifiee_{entite}_{id_jour}")
        model.AddBoolOr([*libres, sacrifiee])
        modele.penalites.pause_sacrifiee.append(sacrifiee)


def limite_heures_enseignants(modele: ModeleEdt) -> None:
    """Les heures d'un enseignant dans la semaine (cours déjà placés compris) restent sous sa limite."""
    fixed_course_ids = modele.fixed_course_ids
    for teacher_id, e in modele.all_teachers.items():
        limit = e.plafond_semaine

        fixed_duration = 0
        for fixed in modele.fixed_courses:
            fc = fixed.cours
            if teacher_id in [te.id for te in fc.enseignants]:
                fixed_duration += int(fc.duree * 60)

        var_duration_expr = []
        for id_cours, c in enumerate(modele.cours):
            if id_cours in fixed_course_ids:
                continue
            vars_for_teacher = modele.teacher_course_vars.get((teacher_id, id_cours), [])
            if vars_for_teacher:
                var_duration_expr.append(int(c.duree * 60) * sum(vars_for_teacher))

        if var_duration_expr:
            modele.model.Add(fixed_duration + sum(var_duration_expr) <= limit)

    for (
        teacher_id,
        teaching_id,
        course_type,
    ), limit_minutes in modele.teacher_teaching_limits.items():
        fixed_duration = 0
        for fixed in modele.fixed_courses:
            fc = fixed.cours
            if (
                teacher_id in [te.id for te in fc.enseignants]
                and fc.matiere.id == teaching_id
                and fc.type == course_type
            ):
                fixed_duration += int(fc.duree_comptee * 60)

        var_duration_expr = []
        for id_cours, c in enumerate(modele.cours):
            if id_cours in fixed_course_ids:
                continue
            if c.matiere.id == teaching_id and c.type == course_type:
                vars_for_teacher = modele.teacher_course_vars.get((teacher_id, id_cours), [])
                if vars_for_teacher:
                    var_duration_expr.append(int(c.duree_comptee * 60) * sum(vars_for_teacher))

        if var_duration_expr:
            modele.model.Add(fixed_duration + sum(var_duration_expr) <= limit_minutes)


def limite_heures_quotidiennes_enseignants(modele: ModeleEdt) -> None:
    """Les heures d'un enseignant sur une même journée restent sous la limite quotidienne de sa catégorie."""
    fixed_course_ids = modele.fixed_course_ids
    for teacher_id, e in modele.all_teachers.items():
        daily_limit = e.plafond_jour

        for id_jour in range(len(jours)):
            fixed_duration = 0
            for fixed in modele.fixed_courses:
                if fixed.id_jour == id_jour and teacher_id in [
                    te.id for te in fixed.cours.enseignants
                ]:
                    fixed_duration += int(fixed.cours.duree * 60)

            var_duration_expr = []
            for id_cours, c in enumerate(modele.cours):
                if id_cours in fixed_course_ids:
                    continue
                day_vars = modele.teacher_course_day_vars.get((teacher_id, id_cours, id_jour), [])
                if day_vars:
                    var_duration_expr.append(int(c.duree * 60) * sum(day_vars))

            if var_duration_expr:
                modele.model.Add(fixed_duration + sum(var_duration_expr) <= daily_limit)


Placement = tuple[int, int, Any, bool]
"""Un cours d'un enseignant : (id du cours, créneau de fin, expression « placé », cours fixé)."""


def _chaines_consecutives(
    placements_par_debut: dict[int, list[Placement]], longueur: int
) -> list[list[Placement]]:
    """Toutes les suites de `longueur` cours distincts où chacun commence à la fin du précédent."""
    chaines: list[list[Placement]] = []

    def prolonger(chaine: list[Placement], ids_utilises: set[int]) -> None:
        if len(chaine) == longueur:
            chaines.append(list(chaine))
            return
        for suivant in placements_par_debut.get(chaine[-1][1], []):
            id_suivant = suivant[0]
            if id_suivant not in ids_utilises:
                chaine.append(suivant)
                ids_utilises.add(id_suivant)
                prolonger(chaine, ids_utilises)
                ids_utilises.remove(id_suivant)
                chaine.pop()

    for placements in placements_par_debut.values():
        for placement in placements:
            prolonger([placement], {placement[0]})
    return chaines


def limite_cours_consecutifs_enseignants(modele: ModeleEdt) -> None:
    """Un enseignant ne peut pas enchaîner plus que son nombre maximum de cours consécutifs."""
    fixed_course_ids = modele.fixed_course_ids

    for teacher_id, e in modele.all_teachers.items():
        max_consec = e.max_consecutifs

        for id_jour in range(len(jours)):
            course_starts: defaultdict[tuple[int, int], list[cp_model.IntVar]] = defaultdict(list)

            # 1. Variables de cours à une salle
            for (
                id_cours,
                id_j,
                start_idx,
                _salle_num,
                ens_tuple,
            ), var in modele.start_vars.items():
                if (
                    id_j == id_jour
                    and id_cours not in fixed_course_ids
                    and any(te.id == teacher_id for te in ens_tuple)
                ):
                    course_starts[(id_cours, start_idx)].append(var)

            # 2. Variables de cours jumelés
            for (id_cours, id_j, start_idx, ens_tuple), (depart, _) in modele.jumelage_vars.items():
                if (
                    id_j == id_jour
                    and id_cours not in fixed_course_ids
                    and any(te.id == teacher_id for te in ens_tuple)
                ):
                    course_starts[(id_cours, start_idx)].append(depart)

            placements_by_start: defaultdict[int, list[tuple[int, int, Any, bool]]] = defaultdict(
                list
            )

            for (id_cours, start_idx), vars_list in course_starts.items():
                c = modele.cours[id_cours]
                duration_slots = duree_en_creneaux(c.duree)
                end_slot = start_idx + duration_slots
                expr = sum(vars_list)
                placements_by_start[start_idx].append((id_cours, end_slot, expr, False))

            # 3. Cours fixés
            for fixed in modele.fixed_courses:
                if fixed.id_jour == id_jour and any(
                    te.id == teacher_id for te in fixed.cours.enseignants
                ):
                    start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
                    if start_idx is not None:
                        duration_slots = duree_en_creneaux(fixed.cours.duree)
                        end_slot = start_idx + duration_slots
                        placements_by_start[start_idx].append(
                            (fixed.id_cours, end_slot, modele.model.NewConstant(1), True)
                        )

            # Recherche des chaînes de longueur max_consec + 1
            chains = _chaines_consecutives(placements_by_start, max_consec + 1)

            added_chains: set[tuple[tuple[int, int], ...]] = set()
            for chain in chains:
                if all(item[3] for item in chain):
                    continue
                sig = tuple((item[0], item[1]) for item in chain)
                if sig in added_chains:
                    continue
                added_chains.add(sig)
                modele.model.Add(sum(item[2] for item in chain) <= max_consec)
