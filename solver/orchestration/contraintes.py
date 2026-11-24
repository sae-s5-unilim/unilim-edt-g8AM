"""
Règles strictes posées sur les variables de départ.

Toujours appliquées : une seule affectation par cours, pas de chevauchement de salle, d'enseignant
ou de groupe. Réglable : le volume horaire hebdomadaire des enseignants.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable
from typing import Any

from ortools.sat.python import cp_model

from models.cours import Cours
from models.enseignant import Enseignant
from models.jours import Jour
from orchestration.grille import HORAIRE_TO_INDEX, duree_en_creneaux, jours
from orchestration.modele import CoursFixe, ModeleEdt, Occupation
from orchestration.options import Options

# Volume horaire hebdomadaire maximum (en minutes) selon le statut de l'enseignant
STATUS_LIMITS: dict[str, int] = {
    "RESEARCHER": 15 * 60,
    "CONTRACTOR": 20 * 60,
    "STAFF": 35 * 60,
    "OTHER": 35 * 60,
}
LIMITE_PAR_DEFAUT = 35 * 60

# Volume horaire quotidien maximum (en minutes) selon le statut de l'enseignant
DAILY_STATUS_LIMITS: dict[str, int] = {
    "RESEARCHER": 4 * 60,
    "CONTRACTOR": 6 * 60,
    "STAFF": 7 * 60,
    "OTHER": 7 * 60,
}
LIMITE_QUOTIDIENNE_PAR_DEFAUT = 7 * 60

# Nombre maximum de cours consécutifs selon le statut de l'enseignant
CONSECUTIVE_COURSES_LIMITS: dict[str, int] = {
    "RESEARCHER": 2,
    "CONTRACTOR": 3,
    "STAFF": 3,
    "OTHER": 3,
}
LIMITE_CONSECUTIFS_PAR_DEFAUT = 3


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


def _minutes(c: Cours) -> int:
    return int(c.duree * 60)


def _minutes_fixees(
    modele: ModeleEdt, teacher_id: int, garder: Callable[[CoursFixe], bool] = lambda _: True
) -> int:
    """Minutes des cours déjà placés de l'enseignant, parmi ceux que `garder` retient."""
    return sum(
        _minutes(fixed.cours)
        for fixed in modele.fixed_courses
        if teacher_id in [te.id for te in fixed.cours.enseignants] and garder(fixed)
    )


def _minutes_a_placer(
    modele: ModeleEdt,
    variables_du_cours: Callable[[int], list[cp_model.IntVar]],
    garder: Callable[[Cours], bool] = lambda _: True,
) -> list[Any]:
    """Durée × variables de chaque cours à placer que `garder` retient et qui en a."""
    fixed_course_ids = modele.fixed_course_ids
    termes = []
    for id_cours, c in enumerate(modele.cours):
        if id_cours in fixed_course_ids or not garder(c):
            continue
        variables = variables_du_cours(id_cours)
        if variables:
            termes.append(_minutes(c) * sum(variables))
    return termes


def _plafonner(modele: ModeleEdt, minutes_fixees: int, termes: list[Any], limite: int) -> None:
    if termes:
        modele.model.Add(minutes_fixees + sum(termes) <= limite)


def limite_heures_enseignants(modele: ModeleEdt) -> None:
    """Les heures d'un enseignant dans la semaine (cours déjà placés compris) restent sous sa limite."""
    for teacher_id, e in modele.all_teachers.items():
        _plafonner(
            modele,
            _minutes_fixees(modele, teacher_id),
            _minutes_a_placer(
                modele,
                lambda id_cours, t=teacher_id: modele.teacher_course_vars.get((t, id_cours), []),
            ),
            STATUS_LIMITS.get(e.status, LIMITE_PAR_DEFAUT),
        )

    for (
        teacher_id,
        teaching_id,
        course_type,
    ), limit_minutes in modele.teacher_teaching_limits.items():

        def meme_ressource(c: Cours, r: int = teaching_id, t: str = course_type) -> bool:
            return c.matiere.id == r and c.type == t

        _plafonner(
            modele,
            _minutes_fixees(modele, teacher_id, lambda fixed, m=meme_ressource: m(fixed.cours)),
            _minutes_a_placer(
                modele,
                lambda id_cours, t=teacher_id: modele.teacher_course_vars.get((t, id_cours), []),
                meme_ressource,
            ),
            limit_minutes,
        )


def limite_heures_quotidiennes_enseignants(modele: ModeleEdt) -> None:
    """Les heures d'un enseignant sur une même journée restent sous sa limite quotidienne selon son statut."""
    for teacher_id, e in modele.all_teachers.items():
        daily_limit = DAILY_STATUS_LIMITS.get(e.status, LIMITE_QUOTIDIENNE_PAR_DEFAUT)
        for id_jour in range(len(jours)):
            _plafonner(
                modele,
                _minutes_fixees(modele, teacher_id, lambda fixed, j=id_jour: fixed.id_jour == j),
                _minutes_a_placer(
                    modele,
                    lambda id_cours, t=teacher_id, j=id_jour: modele.teacher_course_day_vars.get(
                        (t, id_cours, j), []
                    ),
                ),
                daily_limit,
            )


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


def _departs_enseignant_jour(
    modele: ModeleEdt, teacher_id: int, id_jour: int
) -> defaultdict[tuple[int, int], list[cp_model.IntVar]]:
    """(cours, créneau de départ) -> variables de départ des cours à placer de l'enseignant ce jour-là."""
    fixed_course_ids = modele.fixed_course_ids

    def concerne(id_cours: int, id_j: int, ens_tuple: tuple[Enseignant, ...]) -> bool:
        return (
            id_j == id_jour
            and id_cours not in fixed_course_ids
            and any(te.id == teacher_id for te in ens_tuple)
        )

    departs: defaultdict[tuple[int, int], list[cp_model.IntVar]] = defaultdict(list)
    # 1. Variables de cours à une salle
    for (id_cours, id_j, start_idx, _salle, ens_tuple), var in modele.start_vars.items():
        if concerne(id_cours, id_j, ens_tuple):
            departs[(id_cours, start_idx)].append(var)
    # 2. Variables de cours jumelés
    for (id_cours, id_j, start_idx, ens_tuple), (depart, _) in modele.jumelage_vars.items():
        if concerne(id_cours, id_j, ens_tuple):
            departs[(id_cours, start_idx)].append(depart)
    return departs


def _placements_enseignant_jour(
    modele: ModeleEdt, teacher_id: int, id_jour: int
) -> defaultdict[int, list[Placement]]:
    """Créneau de départ -> les cours de l'enseignant ce jour-là, à placer puis déjà placés."""
    placements: defaultdict[int, list[Placement]] = defaultdict(list)
    for (id_cours, start_idx), vars_list in _departs_enseignant_jour(
        modele, teacher_id, id_jour
    ).items():
        end_slot = start_idx + duree_en_creneaux(modele.cours[id_cours].duree)
        placements[start_idx].append((id_cours, end_slot, sum(vars_list), False))

    # 3. Cours fixés
    for fixed in modele.fixed_courses:
        if fixed.id_jour != id_jour or not any(
            te.id == teacher_id for te in fixed.cours.enseignants
        ):
            continue
        start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
        if start_idx is None:
            continue
        end_slot = start_idx + duree_en_creneaux(fixed.cours.duree)
        placements[start_idx].append((fixed.id_cours, end_slot, modele.model.NewConstant(1), True))
    return placements


def _interdire_chaines(modele: ModeleEdt, chaines: list[list[Placement]], max_consec: int) -> None:
    """Chaque chaîne qui compte au moins un cours à placer ne peut pas être entièrement placée."""
    added_chains: set[tuple[tuple[int, int], ...]] = set()
    for chain in chaines:
        if all(item[3] for item in chain):
            continue
        sig = tuple((item[0], item[1]) for item in chain)
        if sig in added_chains:
            continue
        added_chains.add(sig)
        modele.model.Add(sum(item[2] for item in chain) <= max_consec)


def limite_cours_consecutifs_enseignants(modele: ModeleEdt) -> None:
    """Un enseignant ne peut pas enchaîner plus que son nombre maximum de cours consécutifs."""
    for teacher_id, e in modele.all_teachers.items():
        max_consec = CONSECUTIVE_COURSES_LIMITS.get(e.status, LIMITE_CONSECUTIFS_PAR_DEFAUT)
        for id_jour in range(len(jours)):
            placements = _placements_enseignant_jour(modele, teacher_id, id_jour)
            # Recherche des chaînes de longueur max_consec + 1
            chaines = _chaines_consecutives(placements, max_consec + 1)
            _interdire_chaines(modele, chaines, max_consec)
