"""
L'état du modèle CP-SAT pendant une génération.

Avant le découpage, ces structures étaient une quinzaine de variables locales de `do_generation`,
modifiées par des fonctions imbriquées. Les regrouper permet de les passer d'une étape à l'autre.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from typing import Any

from ortools.sat.python import cp_model

from models.cours import Cours
from models.enseignant import Enseignant
from models.salle import Salle
from orchestration.arret import surveiller_arret
from orchestration.grille import CRANEAUX_COUNT, PAUSE_INDICES
from planning.autonomie import creer_sous_cours_tp, peut_etre_coupe_en_tp

# Occupations : (jour, salle), (enseignant, jour) ou (groupe, jour) -> une liste de variables par créneau.
Occupation = defaultdict[tuple[Any, Any], list[list[cp_model.IntVar]]]


def _occupation() -> Occupation:
    return defaultdict(lambda: [[] for _ in range(CRANEAUX_COUNT)])


def publics_des_cours(cours: list[Cours]) -> list[set[str]]:
    """Pour chaque cours, ses groupes et tous leurs sous-groupes (récursivement) : qui est occupé."""
    publics: list[set[str]] = []
    for c in cours:
        groupes_set: set[str] = set()
        for g in c.groupes:
            groupes_set.add(g.nom)
            for sous_groupe in g.get_all_sous_groupes():
                groupes_set.add(sous_groupe.nom)
        publics.append(groupes_set)
    return publics


@dataclass
class Penalites:
    """Les variables pénalisées (ou récompensées) dans l'objectif, par préférence."""

    debut: list[cp_model.IntVar] = field(default_factory=list)
    tardifs: list[Any] = field(default_factory=list)
    trous: list[cp_model.IntVar] = field(default_factory=list)
    jeudi_aprem: list[cp_model.IntVar] = field(default_factory=list)
    cm_matin: list[cp_model.IntVar] = field(default_factory=list)
    jumelage: list[cp_model.IntVar] = field(default_factory=list)
    surplus_capacite: list[Any] = field(default_factory=list)
    amphi: list[cp_model.IntVar] = field(default_factory=list)
    indispo_souhaitee: list[cp_model.IntVar] = field(default_factory=list)
    creneau_prefere_enseignant: list[Any] = field(default_factory=list)
    changement_salle_enseignant: list[Any] = field(default_factory=list)
    changement_salle_groupe: list[Any] = field(default_factory=list)
    regularite: list[cp_model.IntVar] = field(default_factory=list)
    autonomie: list[cp_model.IntVar] = field(default_factory=list)
    trous_groupes: list[Any] = field(default_factory=list)
    cm_avant_td_tp: list[Any] = field(default_factory=list)
    # Déjà multipliées par leur poids, qui dépend du statut de l'enseignant
    jours_presence_enseignant: list[Any] = field(default_factory=list)
    # Déjà multipliées par leur poids, qui dépend du statut de l'enseignant
    trous_enseignants: list[Any] = field(default_factory=list)
    # Pause déjeuner impossible à garder, à cause de cours déjà placés (#232)
    pause_sacrifiee: list[cp_model.IntVar] = field(default_factory=list)
    # Créneaux de cours dans la fenêtre de pause (#232) : l'entamer reste un dernier recours
    pause_entamee: list[Any] = field(default_factory=list)
    # Places manquantes en condition examen, pour une évaluation
    capacite_examen_insuffisante: list[Any] = field(default_factory=list)
    # Évaluation répartie sur deux salles faute de capacité examen suffisante
    repartition_evaluation: list[cp_model.IntVar] = field(default_factory=list)
    equilibre_groupes: list[Any] = field(default_factory=list)
    # Créneaux de CM au-delà de la limite d'une journée
    cm_exces_jour: list[Any] = field(default_factory=list)
    # TD en autonomie découpés en TP par sous-groupe
    split_autonomie: list[cp_model.IntVar] = field(default_factory=list)


@dataclass
class CoursFixe:
    """Un cours déjà placé (génération en complétant) : il n'a pas de variable, il occupe sa place."""

    id_cours: int
    cours: Cours
    id_jour: int
    heure_debut: str


class ModeleEdt:
    def __init__(
        self, cours: list[Cours], pause_indices: set[int] = PAUSE_INDICES, pause_creneaux: int = 2
    ) -> None:
        # Créer un nouveau modèle à chaque appel pour éviter l'accumulation de contraintes
        self.model = cp_model.CpModel()
        self.split_groups: dict[int, list[int]] = {}
        self.virtual_split_ids: set[int] = set()
        self.split_vars: dict[int, cp_model.IntVar] = {}

        expanded_cours = list(cours)
        for id_cours, c in enumerate(cours):
            if peut_etre_coupe_en_tp(c):
                sub_ids: list[int] = []
                for sub_c in creer_sous_cours_tp(c):
                    sub_idx = len(expanded_cours)
                    expanded_cours.append(sub_c)
                    sub_ids.append(sub_idx)
                    self.virtual_split_ids.add(sub_idx)
                self.split_groups[id_cours] = sub_ids

        self.cours = expanded_cours
        # Pause déjeuner de l'année, du lundi au vendredi (#232) : la fenêtre, et le nombre de
        # créneaux de 30 min à garder libres d'affilée dedans
        self.pause_indices = pause_indices
        self.pause_creneaux = pause_creneaux
        # Pause habituelle (1 h 30 depuis le début de la fenêtre) : l'entamer est un dernier recours
        self.pause_habituelle = set(sorted(pause_indices)[:3])
        self.publics = publics_des_cours(self.cours)

        # Départ avec une seule salle : (cours, jour, créneau, salle, enseignants_tuple) -> variable
        self.start_vars: dict[
            tuple[int, int, int, str, tuple[Enseignant, ...]], cp_model.IntVar
        ] = {}
        # Jumelage (salles/jumelage.py) : (cours, jour, créneau, enseignants_tuple) -> (variable de départ, [(salle, variable)])
        self.jumelage_vars: dict[
            tuple[int, int, int, tuple[Enseignant, ...]],
            tuple[cp_model.IntVar, list[tuple[Salle, cp_model.IntVar]]],
        ] = {}
        # Cours jumelés impossibles à placer, avec leur motif (remontés en ROOM_PAIRING)
        self.jumelage_motifs: dict[int, str] = {}
        self.fixed_courses: list[CoursFixe] = []

        # Toutes les variables de départ d'un cours (une seule doit valoir 1)
        self.course_assignments: list[list[cp_model.IntVar]] = [[] for _ in self.cours]
        self.course_day_start_map: defaultdict[tuple[int, int, int], list[cp_model.IntVar]] = (
            defaultdict(list)
        )
        self.room_time_usage: Occupation = _occupation()
        self.teacher_time_usage: Occupation = _occupation()
        self.group_time_usage: Occupation = _occupation()
        self.penalites = Penalites()

        # Suivi des variables par enseignant pour les limites d'heures
        self.teacher_course_vars: defaultdict[tuple[int, int], list[cp_model.IntVar]] = defaultdict(
            list
        )
        self.teacher_course_day_vars: defaultdict[tuple[int, int, int], list[cp_model.IntVar]] = (
            defaultdict(list)
        )
        self.all_teachers: dict[int, Enseignant] = {}
        self.teacher_teaching_limits: dict[tuple[int, int, str], int] = {}

        for c in cours:
            for e in c.enseignants:
                self.all_teachers[e.id] = e
            if getattr(c, "enseignants_possibles", None):
                for e in c.enseignants_possibles:
                    self.all_teachers[e.id] = e
            if getattr(c, "heures_max_par_enseignant", None):
                for teacher_id, max_hours in c.heures_max_par_enseignant.items():
                    if max_hours is not None:
                        self.teacher_teaching_limits[(teacher_id, c.matiere.id, c.type)] = int(
                            max_hours * 60
                        )

    @property
    def fixed_course_ids(self) -> set[int]:
        return {fixed.id_cours for fixed in self.fixed_courses}

    def ajouter_depart(
        self, id_cours: int, id_jour: int, start_idx: int, var: cp_model.IntVar
    ) -> None:
        """Enregistre une variable de départ possible du cours."""
        self.course_assignments[id_cours].append(var)
        self.course_day_start_map[(id_cours, id_jour, start_idx)].append(var)

    def occuper_salle(self, var: Any, id_jour: int, numero: str, slot_range: Iterable[int]) -> None:
        room_slots = self.room_time_usage[(id_jour, numero)]
        for slot in slot_range:
            room_slots[slot].append(var)

    def occuper_enseignants(
        self, var: Any, id_jour: int, teacher_codes: Iterable[str], slot_range: range
    ) -> None:
        for teacher_code in teacher_codes:
            teacher_slots = self.teacher_time_usage[(teacher_code, id_jour)]
            for slot in slot_range:
                teacher_slots[slot].append(var)

    def occuper_groupes(
        self, var: Any, id_jour: int, groupes: Iterable[str], slot_range: range
    ) -> None:
        for groupe in groupes:
            groupe_slots = self.group_time_usage[(groupe, id_jour)]
            for slot in slot_range:
                groupe_slots[slot].append(var)

    def enregistrer_variable_enseignant(
        self, enseignant: Enseignant, id_cours: int, id_jour: int, var: cp_model.IntVar
    ) -> None:
        self.all_teachers[enseignant.id] = enseignant
        self.teacher_course_vars[(enseignant.id, id_cours)].append(var)
        self.teacher_course_day_vars[(enseignant.id, id_cours, id_jour)].append(var)

    def resoudre(
        self, arret_demande: Callable[[], bool] | None = None
    ) -> tuple[cp_model.CpSolver, Any]:
        print("Résolution...")
        solver = cp_model.CpSolver()
        # 90 s par promotion : 60 s ne suffisaient pas à placer tous les cours d'une promotion
        # chargée (BUT1, semaine 9). Les trois promotions doivent tenir dans le délai d'attente de
        # l'écran (TIMETABLE_GENERATION_TIMEOUT, apps/web/src/constants).
        solver.parameters.max_time_in_seconds = 90.0
        solver.parameters.random_seed = 42
        # La génération peut être annulée pendant ce calcul
        with surveiller_arret(solver, arret_demande):
            status = solver.Solve(self.model)
        return solver, status
