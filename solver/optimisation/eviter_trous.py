"""
Éviter les trous dans l'emploi du temps : des groupes d'étudiants, et des enseignants.

Cette règle est une préférence flexible (soft constraint / best-effort) :
- Pour chaque entité (groupe ou enseignant) et pour chaque jour, les créneaux libres situés
  entre son premier et son dernier cours de la journée sont comptabilisés comme des trous.
- Elle cherche à compacter la journée en minimisant ces créneaux vides.
- La pause déjeuner réglementaire (créneaux de midi interdits) n'est pas considérée comme un trou.
- Si des contraintes fortes (disponibilités des enseignants, capacité des salles) imposent
  des trous dans la journée, le solveur place quand même les cours (« fait sans ») au lieu
  d'échouer.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterator
from typing import Any

from models.cours import Cours
from models.enseignant import Enseignant
from orchestration.grille import CRANEAUX_COUNT, PAUSE_INDICES, duree_en_creneaux, jours
from orchestration.modele import ModeleEdt, Occupation
from orchestration.options import Options

# Pénalité par demi-heure de trou entre le premier et le dernier cours d'un groupe dans une journée
POIDS_TROUS_GROUPE = 8
# Pénalité par demi-heure de trou entre le premier et le dernier cours d'un enseignant. Une personne
# venue de l'extérieur (`Enseignant.vient_de_l_exterieur`, un vacataire par exemple) l'est davantage.
POIDS_TROUS_ENSEIGNANT = 12
POIDS_TROUS_VACATAIRE = 25


def poids_trous(enseignant: Enseignant) -> int:
    return POIDS_TROUS_VACATAIRE if enseignant.vient_de_l_exterieur else POIDS_TROUS_ENSEIGNANT


def _occupation_par_creneau(
    modele: ModeleEdt, entite: Any, id_jour: int, slot_vars: list[list[Any]]
) -> list[Any]:
    """Pour chaque créneau, une expression qui vaut 1 si l'entité y a cours."""
    occ_vars: list[Any] = []
    for t in range(CRANEAUX_COUNT):
        vars_in_slot = slot_vars[t]
        if not vars_in_slot:
            occ_vars.append(modele.model.NewConstant(0))
        elif len(vars_in_slot) == 1:
            occ_vars.append(vars_in_slot[0])
        else:
            # Créer une variable booléenne représentant l'occupation du créneau
            # La contrainte pas_de_chevauchement garantit sum(vars_in_slot) <= 1
            occ_t = modele.model.NewBoolVar(f"occ_{entite}_{id_jour}_{t}")
            modele.model.Add(occ_t == sum(vars_in_slot))
            occ_vars.append(occ_t)
    return occ_vars


def _actif_avant(modele: ModeleEdt, entite: Any, id_jour: int, occ_vars: list[Any]) -> list[Any]:
    """actif_avant[t] = 1 s'il y a un cours au créneau t ou avant."""
    actif_avant: list[Any] = [occ_vars[0]]
    for t in range(1, CRANEAUX_COUNT):
        prefix = modele.model.NewBoolVar(f"act_av_{entite}_{id_jour}_{t}")
        modele.model.AddMaxEquality(prefix, [actif_avant[t - 1], occ_vars[t]])
        actif_avant.append(prefix)
    return actif_avant


def _actif_apres(modele: ModeleEdt, entite: Any, id_jour: int, occ_vars: list[Any]) -> list[Any]:
    """actif_apres[t] = 1 s'il y a un cours au créneau t ou après."""
    actif_apres: list[Any] = [None] * CRANEAUX_COUNT
    actif_apres[CRANEAUX_COUNT - 1] = occ_vars[CRANEAUX_COUNT - 1]
    for t in range(CRANEAUX_COUNT - 2, -1, -1):
        suffix = modele.model.NewBoolVar(f"act_ap_{entite}_{id_jour}_{t}")
        modele.model.AddMaxEquality(suffix, [actif_apres[t + 1], occ_vars[t]])
        actif_apres[t] = suffix
    return actif_apres


def _trous_par_entite_jour(
    modele: ModeleEdt, occupation: Occupation
) -> Iterator[tuple[Any, int, Any]]:
    """
    Calcule, pour chaque (entité, jour) d'une occupation (groupe ou enseignant), les créneaux
    encadrés par des cours de l'entité ce jour-là mais non occupés : des trous. Produit un triplet
    (entité, jour, variable de trou) par trou possible ; chaque variable vaut 1 si ce créneau est
    bien un trou dans la solution retenue.
    """
    for (entite, id_jour), slot_vars in occupation.items():
        # Vérifier si cette entité a au moins un cours potentiel ce jour-là
        if not any(len(vars_in_slot) > 0 for vars_in_slot in slot_vars):
            continue

        occ_vars = _occupation_par_creneau(modele, entite, id_jour, slot_vars)
        actif_avant = _actif_avant(modele, entite, id_jour, occ_vars)
        actif_apres = _actif_apres(modele, entite, id_jour, occ_vars)

        # Un créneau t est un trou si :
        # - t n'est pas dans la pause déjeuner
        # - il est encadré par des cours : actif_avant[t - 1] == 1 et actif_apres[t + 1] == 1
        # - il n'est pas occupé : occ_vars[t] == 0
        for t in range(1, CRANEAUX_COUNT - 1):
            if t in modele.pause_indices:
                continue

            dans_plage = modele.model.NewBoolVar(f"plage_{entite}_{id_jour}_{t}")
            modele.model.AddMinEquality(dans_plage, [actif_avant[t - 1], actif_apres[t + 1]])

            trou_var = modele.model.NewBoolVar(f"trou_{entite}_{id_jour}_{t}")
            # trou_var = 1 <=> dans_plage == 1 et non(occ_vars[t]) == 1
            modele.model.AddMinEquality(trou_var, [dans_plage, occ_vars[t].Not()])

            yield entite, id_jour, trou_var


def est_eviter_trous_active(options: Options) -> bool:
    """Indique si la préférence d'évitement des trous pour les groupes est activée."""
    return bool(getattr(options, "pref_eviter_trous", False))


def ajouter_penalites_eviter_trous(modele: ModeleEdt, options: Options) -> None:
    """Construit les variables de pénalité de trous pour chaque groupe et chaque jour."""
    if not est_eviter_trous_active(options):
        return
    for _groupe_nom, _id_jour, trou_var in _trous_par_entite_jour(modele, modele.group_time_usage):
        modele.penalites.trous_groupes.append(trou_var)


def est_eviter_trous_enseignant_active(options: Options) -> bool:
    """Indique si la préférence d'évitement des trous pour les enseignants est activée."""
    return bool(getattr(options, "pref_eviter_trous_enseignant", False))


def ajouter_penalites_eviter_trous_enseignant(modele: ModeleEdt, options: Options) -> None:
    """
    Construit les variables de pénalité de trous pour chaque enseignant et chaque jour, pondérées
    par `poids_trous` : un vacataire est pénalisé davantage qu'un enseignant permanent.
    """
    if not est_eviter_trous_enseignant_active(options):
        return

    enseignant_par_code = {e.code: e for e in modele.all_teachers.values()}
    for teacher_code, _id_jour, trou_var in _trous_par_entite_jour(
        modele, modele.teacher_time_usage
    ):
        enseignant = enseignant_par_code.get(teacher_code)
        if enseignant is None:
            continue
        modele.penalites.trous_enseignants.append(poids_trous(enseignant) * trou_var)


def _trous_constates(
    occupation: dict[tuple[Any, int], set[int]], pause_indices: set[int]
) -> Iterator[tuple[Any, int, int, str]]:
    """
    (entité, jour, nombre de créneaux de trou, nom du jour) pour chaque journée qui a des trous :
    les créneaux libres entre le premier et le dernier cours, hors pause déjeuner.
    """
    for (entite, day_idx), slots_occupes in sorted(occupation.items()):
        if len(slots_occupes) < 2:
            continue
        trous_slots = [
            s
            for s in range(min(slots_occupes) + 1, max(slots_occupes))
            if s not in slots_occupes and s not in pause_indices
        ]
        if trous_slots:
            jour_nom = jours[day_idx].value if day_idx < len(jours) else f"Jour {day_idx}"
            yield entite, day_idx, len(trous_slots), jour_nom


def _en_heures(nb_creneaux: int) -> str:
    """« 1.5 » pour trois créneaux de 30 min, « 2 » pour quatre."""
    return f"{nb_creneaux * 0.5:.1f}".rstrip("0").rstrip(".")


def _publics(c: Cours) -> set[str]:
    """Les groupes du cours et tous leurs sous-groupes."""
    groupes_cours: set[str] = set()
    for g in c.groupes:
        groupes_cours.add(g.nom)
        for sg in g.get_all_sous_groupes():
            groupes_cours.add(sg.nom)
    return groupes_cours


def _occupation_groupes(
    events: list[dict[str, Any]], cours_by_id: dict[Any, Cours]
) -> defaultdict[tuple[str, int], set[int]]:
    """Par (groupe, dayIndex), les créneaux occupés."""
    occupation: defaultdict[tuple[str, int], set[int]] = defaultdict(set)
    for evt in events:
        day_idx = evt.get("dayIndex")
        c = cours_by_id.get(evt.get("slotId")) if day_idx is not None else None
        start_idx = evt.get("startIndex")
        if not c or start_idx is None:
            continue
        # en nombre de créneaux ou calculer depuis startTime / endTime
        duration = evt.get("duration")
        duree_creneaux = duration if duration is not None else duree_en_creneaux(c.duree)
        for g_nom in _publics(c):
            for s in range(start_idx, start_idx + duree_creneaux):
                occupation[(g_nom, day_idx)].add(s)
    return occupation


def _bilan(messages: list[str], bilan: str) -> list[str]:
    messages.append(bilan)
    print(bilan)
    return messages


def analyser_trous_groupes(
    events: list[dict[str, Any]],
    cours: list[Cours],
    pause_indices: set[int] = PAUSE_INDICES,
) -> list[str]:
    """
    Rapporte les trous constatés dans l'emploi du temps des groupes et produit un bilan best-effort.
    """
    occupation = _occupation_groupes(events, {c.id: c for c in cours})
    messages: list[str] = []
    total_trous = 0
    for g_nom, _day_idx, nb_trous, jour_nom in _trous_constates(occupation, pause_indices):
        total_trous += nb_trous
        msg = (
            f"[Trous groupes] Groupe {g_nom} le {jour_nom} : {_en_heures(nb_trous)}h de trou "
            f"({nb_trous} créneau(x) libre(s) entre premier et dernier cours)."
        )
        messages.append(msg)
        print(msg)

    if total_trous > 0:
        bilan = f"[Trous groupes] Bilan best-effort : {total_trous} créneau(x) de 30 min de trou constatés pour les groupes."
    else:
        bilan = "[Trous groupes] Bilan best-effort : 0 trou dans la journée des groupes (journées compactes)."
    return _bilan(messages, bilan)


def _occupation_enseignants(
    events: list[dict[str, Any]], cours_by_id: dict[Any, Cours]
) -> defaultdict[tuple[int, int], set[int]]:
    """Par (teacher_id, dayIndex), les créneaux occupés."""
    occupation: defaultdict[tuple[int, int], set[int]] = defaultdict(set)
    for evt in events:
        day_idx = evt.get("dayIndex")
        start_idx = evt.get("startIndex")
        if day_idx is None or start_idx is None:
            continue
        c = cours_by_id.get(evt.get("slotId"))
        duration = evt.get("duration")
        duree_creneaux = (
            duration if duration is not None else (duree_en_creneaux(c.duree) if c else 1)
        )
        for teacher_id in evt.get("teacherIds", []):
            for s in range(start_idx, start_idx + duree_creneaux):
                occupation[(teacher_id, day_idx)].add(s)
    return occupation


def analyser_trous_enseignants(
    events: list[dict[str, Any]],
    cours: list[Cours],
    pause_indices: set[int] = PAUSE_INDICES,
) -> list[str]:
    """
    Rapporte les trous constatés dans l'emploi du temps de chaque enseignant et produit un bilan
    best-effort.
    """
    enseignants: dict[int, Enseignant] = {}
    for c in cours:
        for e in [*c.enseignants, *(c.enseignants_possibles or [])]:
            enseignants[e.id] = e
    occupation = _occupation_enseignants(events, {c.id: c for c in cours})

    messages: list[str] = []
    total_trous = 0
    for teacher_id, _day_idx, nb_trous, jour_nom in _trous_constates(occupation, pause_indices):
        total_trous += nb_trous
        ens = enseignants.get(teacher_id)
        nom = ens.nom_complet() if ens else f"Enseignant {teacher_id}"
        msg = (
            f"[Trous enseignants] {nom} le {jour_nom} : {_en_heures(nb_trous)}h de trou "
            f"({nb_trous} créneau(x) libre(s) entre premier et dernier cours)."
        )
        messages.append(msg)
        print(msg)

    if total_trous > 0:
        bilan = f"[Trous enseignants] Bilan best-effort : {total_trous} créneau(x) de 30 min de trou constatés pour les enseignants."
    else:
        bilan = "[Trous enseignants] Bilan best-effort : 0 trou dans la journée des enseignants (journées compactes)."
    return _bilan(messages, bilan)
