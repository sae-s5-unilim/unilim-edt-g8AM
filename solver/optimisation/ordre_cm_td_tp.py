"""
Ordre pédagogique : pour une même ressource, le cours magistral (CM) doit précéder les TD et les TP.

Cette règle est une préférence flexible (soft constraint) :
- Dans la semaine : pour une même ressource, les CM doivent se terminer avant le début des TD et TP.
- D'une semaine à l'autre : si le CM d'une ressource a été reporté à une semaine ultérieure et qu'aucun
  CM n'a encore eu lieu, placer les TD/TP dans la semaine courante est pénalisé.
- Si des contraintes fortes (disponibilités, salles) imposent une inversion ou un placement anticipé,
  le solveur place quand même les cours plutôt que de renoncer.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from ortools.sat.python import cp_model

from models.cours import Cours
from orchestration.grille import CRANEAUX_COUNT, HORAIRE_TO_INDEX, duree_en_creneaux, jours
from orchestration.modele import ModeleEdt
from orchestration.options import Options

# Poids d'une inversion CM / TD-TP dans l'objectif (suffisamment fort pour être respecté,
# mais inférieur à POIDS_COURS_NON_PLACE = 10_000 pour ne jamais bloquer le placement).
POIDS_ORDRE_CM_TD_TP = 100


def est_ordre_cm_td_tp_active(options: Options) -> bool:
    """Indique si la préférence d'ordre CM avant TD/TP est activée."""
    return bool(getattr(options, "pref_cm_before_td_tp", False))


def _cours_par_ressource(modele: ModeleEdt) -> dict[int, list[int]]:
    """Indices des cours, regroupés par enseignement (ressource)."""
    cours_par_ressource: dict[int, list[int]] = defaultdict(list)
    for id_cours, c in enumerate(modele.cours):
        ressource_id = c.matiere.id if hasattr(c.matiere, "id") else None
        if ressource_id is not None:
            cours_par_ressource[ressource_id].append(id_cours)
    return cours_par_ressource


def _cours_fixes(modele: ModeleEdt) -> dict[int, tuple[int, int]]:
    """Cours déjà placés : id_cours -> (id_jour, start_idx)."""
    cours_fixes: dict[int, tuple[int, int]] = {}
    for fixed in modele.fixed_courses:
        start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
        if start_idx is not None:
            cours_fixes[fixed.id_cours] = (fixed.id_jour, start_idx)
    return cours_fixes


def _debut_et_placement(
    modele: ModeleEdt, id_cours: int, cours_fixes: dict[int, tuple[int, int]], nom: str
) -> tuple[Any, cp_model.IntVar | None] | None:
    """
    Début du cours dans la semaine (en créneaux) et variable « placé » ; une constante et pas de
    variable pour un cours déjà placé, None pour un cours sans départ possible.
    """
    if id_cours in cours_fixes:
        j, s = cours_fixes[id_cours]
        return j * CRANEAUX_COUNT + s, None
    variables = modele.course_assignments[id_cours]
    if not variables:
        return None
    place = modele.model.NewBoolVar(f"{nom}_{modele.cours[id_cours].id}")
    modele.model.Add(place == sum(variables))
    debut = sum(
        var * (id_jour * CRANEAUX_COUNT + start_idx)
        for (idc, id_jour, start_idx), vars_list in modele.course_day_start_map.items()
        if idc == id_cours
        for var in vars_list
    )
    return debut, place


def _penaliser_inversions_semaine(
    modele: ModeleEdt,
    cms_indices: list[int],
    td_tp_indices: list[int],
    cours_fixes: dict[int, tuple[int, int]],
) -> None:
    """Chaque TD/TP qui commence avant la fin d'un CM de la même ressource est une inversion."""
    for id_cm in cms_indices:
        cm = modele.cours[id_cm]
        placement_cm = _debut_et_placement(modele, id_cm, cours_fixes, "est_place_cm")
        if placement_cm is None:
            continue
        debut_cm, place_cm_var = placement_cm
        fin_cm = debut_cm + duree_en_creneaux(cm.duree)

        for id_td in td_tp_indices:
            placement_td = _debut_et_placement(modele, id_td, cours_fixes, "est_place_td")
            if placement_td is None:
                continue
            debut_td, place_td_var = placement_td

            # violation = 1 si le TD commence avant la fin du CM
            td = modele.cours[id_td]
            violation = modele.model.NewBoolVar(f"inversion_ordre_cm_{cm.id}_td_{td.id}")
            enforce_conditions: list[Any] = [violation.Not()]
            if place_cm_var is not None:
                enforce_conditions.append(place_cm_var)
            if place_td_var is not None:
                enforce_conditions.append(place_td_var)

            modele.model.Add(fin_cm <= debut_td).OnlyEnforceIf(enforce_conditions)
            modele.penalites.cm_avant_td_tp.append(violation)


def _penaliser_cm_futur(
    modele: ModeleEdt, td_tp_indices: list[int], cours_fixes: dict[int, tuple[int, int]]
) -> None:
    """Le CM de la ressource n'a lieu qu'une semaine suivante : chaque TD/TP placé est une inversion."""
    for id_td in td_tp_indices:
        td = modele.cours[id_td]
        violation_inter = modele.model.NewBoolVar(f"cm_futur_violation_slot_{td.id}")
        if id_td in cours_fixes:
            modele.model.Add(violation_inter == 1)
        else:
            vars_td = modele.course_assignments[id_td]
            if not vars_td:
                continue
            modele.model.Add(violation_inter == sum(vars_td))
        modele.penalites.cm_avant_td_tp.append(violation_inter)


def ajouter_penalites_ordre_cm_td_tp(
    modele: ModeleEdt,
    options: Options,
    cm_futurs: set[int] | None = None,
) -> None:
    """
    Ajoute les pénalités pour violation de l'ordre pédagogique CM -> TD/TP.
    """
    if not est_ordre_cm_td_tp_active(options):
        return

    cours_fixes = _cours_fixes(modele)
    for ressource_id, cours_indices in _cours_par_ressource(modele).items():
        cms_indices = [idx for idx in cours_indices if modele.cours[idx].type == "CM"]
        td_tp_indices = [idx for idx in cours_indices if modele.cours[idx].type in ("TD", "TP")]

        # 1. Dans la semaine : la ressource a à la fois des CM et des TD/TP
        if cms_indices and td_tp_indices:
            _penaliser_inversions_semaine(modele, cms_indices, td_tp_indices, cours_fixes)

        # 2. D'une semaine à l'autre :
        # Si la ressource a des TD/TP en semaine courante mais AUCUN CM en semaine courante,
        # et que le CM de cette ressource est prévu/reporté dans une semaine future (cm_futurs).
        if not cms_indices and td_tp_indices and cm_futurs and ressource_id in cm_futurs:
            _penaliser_cm_futur(modele, td_tp_indices, cours_fixes)


def _inversions_ressource(
    evts: list[dict[str, Any]], cours_by_slot: dict[Any, Cours]
) -> tuple[list[str], int]:
    """Les inversions CM -> TD/TP d'une ressource, et le nombre de paires vérifiées."""
    cms = [e for e in evts if e.get("type") == "CM"]
    td_tps = [e for e in evts if e.get("type") in ("TD", "TP")]
    if not cms or not td_tps:
        return [], 0

    messages: list[str] = []
    for cm in cms:
        cm_jour = cm.get("dayIndex", 0)
        cm_fin = cm.get("endTime", "00:00")
        for td in td_tps:
            td_jour = td.get("dayIndex", 0)
            td_debut = td.get("startTime", "00:00")

            # Est-ce que le CM finit avant ou en même temps que le début du TD/TP ?
            # Ordre chronologique dans la semaine : (jour, heure)
            if (cm_jour, cm_fin) <= (td_jour, td_debut):
                continue
            c_td = cours_by_slot.get(td.get("slotId"))
            code_td = c_td.code if c_td else f"Slot {td.get('slotId')}"
            msg = (
                f"[Ordre CM/TD/TP] Inversion pédagogique : {code_td} ({td.get('type')}) "
                f"est placé le {jours[td_jour].value} à {td_debut} avant le CM "
                f"le {jours[cm_jour].value} à {cm.get('startTime')}."
            )
            messages.append(msg)
            print(msg)
    return messages, len(cms) * len(td_tps)


def analyser_ordre_cm_td_tp(
    events: list[dict[str, Any]],
    cours: list[Cours],
) -> list[str]:
    """
    Rapporte les éventuelles inversions d'ordre CM -> TD/TP et produit un bilan.
    """
    messages: list[str] = []
    events_par_ressource: dict[int, list[dict[str, Any]]] = defaultdict(list)
    cours_by_slot = {c.id: c for c in cours}

    for evt in events:
        c = cours_by_slot.get(evt.get("slotId"))
        if c and hasattr(c.matiere, "id") and c.matiere.id is not None:
            events_par_ressource[c.matiere.id].append(evt)

    total_verifications = 0
    for evts in events_par_ressource.values():
        inversions_ressource, verifications = _inversions_ressource(evts, cours_by_slot)
        messages.extend(inversions_ressource)
        total_verifications += verifications

    inversions = len(messages)
    if inversions > 0:
        bilan = f"[Ordre CM/TD/TP] Bilan : {inversions} inversion(s) constatée(s) sur {total_verifications} paires."
    else:
        bilan = f"[Ordre CM/TD/TP] Bilan : ordre respecté pour l'ensemble des {total_verifications} paires CM -> TD/TP."
    messages.append(bilan)
    print(bilan)
    return messages
