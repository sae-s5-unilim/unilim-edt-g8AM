"""
Règles strictes posées sur les variables de départ.

Toujours appliquées : une seule affectation par cours, pas de chevauchement de salle, d'enseignant
ou de groupe. Réglable : le volume horaire hebdomadaire des enseignants.
"""

from __future__ import annotations

from typing import Dict

from orchestration.modele import ModeleEdt, Occupation
from orchestration.options import Options

# Volume horaire hebdomadaire maximum (en minutes) selon le statut de l'enseignant
STATUS_LIMITS: Dict[str, int] = {
    "RESEARCHER": 15 * 60,
    "CONTRACTOR": 20 * 60,
    "STAFF": 35 * 60,
    "OTHER": 35 * 60,
}
LIMITE_PAR_DEFAUT = 35 * 60


def ajouter_contraintes(modele: ModeleEdt, options: Options) -> None:
    afficher_variables_par_cours(modele)
    print("Ajout des contraintes...")
    un_placement_par_cours(modele)
    pas_de_chevauchement(modele.room_time_usage, modele)
    pas_de_chevauchement(modele.teacher_time_usage, modele)
    pas_de_chevauchement(modele.group_time_usage, modele)
    if options.constraint_teacher_hours_limit:
        limite_heures_enseignants(modele)


def afficher_variables_par_cours(modele: ModeleEdt) -> None:
    """Trace de mise au point : un cours sans aucune variable ne pourra pas être placé."""
    fixed_course_ids = modele.fixed_course_ids
    for id_cours, vars_list in enumerate(modele.course_assignments):
        if id_cours not in fixed_course_ids:
            c = modele.cours[id_cours]
            if len(vars_list) == 0:
                print(f"ATTENTION: Cours {c.id} ({c.code} - {c.nom_groupe}) n'a AUCUNE variable de décision créée!")
            else:
                print(f"Cours {c.id} ({c.code} - {c.nom_groupe}): {len(vars_list)} variables")


def un_placement_par_cours(modele: ModeleEdt) -> None:
    """
    Chaque cours à placer prend au plus un de ses départs possibles. Ne pas le placer est permis,
    mais coûte cher dans l'objectif (#220) : un cours impossible n'empêche plus de placer les autres.
    """
    fixed_course_ids = modele.fixed_course_ids
    for id_cours, vars_list in enumerate(modele.course_assignments):
        # Ignorer les cours déjà placés (leur liste est vide)
        if id_cours in fixed_course_ids:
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


def limite_heures_enseignants(modele: ModeleEdt) -> None:
    """Les heures d'un enseignant dans la semaine (cours déjà placés compris) restent sous sa limite."""
    fixed_course_ids = modele.fixed_course_ids
    for teacher_id, e in modele.all_teachers.items():
        limit = STATUS_LIMITS.get(e.status, LIMITE_PAR_DEFAUT)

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

    for (teacher_id, teaching_id, course_type), limit_minutes in modele.teacher_teaching_limits.items():
        fixed_duration = 0
        for fixed in modele.fixed_courses:
            fc = fixed.cours
            if (
                teacher_id in [te.id for te in fc.enseignants]
                and fc.matiere.id == teaching_id
                and fc.type == course_type
            ):
                fixed_duration += int(fc.duree * 60)

        var_duration_expr = []
        for id_cours, c in enumerate(modele.cours):
            if id_cours in fixed_course_ids:
                continue
            if c.matiere.id == teaching_id and c.type == course_type:
                vars_for_teacher = modele.teacher_course_vars.get((teacher_id, id_cours), [])
                if vars_for_teacher:
                    var_duration_expr.append(int(c.duree * 60) * sum(vars_for_teacher))

        if var_duration_expr:
            modele.model.Add(fixed_duration + sum(var_duration_expr) <= limit_minutes)
