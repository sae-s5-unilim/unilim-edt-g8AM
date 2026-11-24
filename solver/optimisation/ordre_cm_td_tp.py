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

    # Regrouper les cours par enseignement (ressource)
    cours_par_ressource: dict[int, list[int]] = defaultdict(list)
    for id_cours, c in enumerate(modele.cours):
        ressource_id = c.matiere.id if hasattr(c.matiere, "id") else None
        if ressource_id is not None:
            cours_par_ressource[ressource_id].append(id_cours)

    # Dictionnaire des cours fixés : id_cours -> (id_jour, start_idx)
    cours_fixes_dict: dict[int, tuple[int, int]] = {}
    for fixed in modele.fixed_courses:
        start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
        if start_idx is not None:
            cours_fixes_dict[fixed.id_cours] = (fixed.id_jour, start_idx)

    # 1. Dans la semaine : pour chaque ressource ayant à la fois des CM et des TD/TP
    for ressource_id, cours_indices in cours_par_ressource.items():
        cms_indices = [idx for idx in cours_indices if modele.cours[idx].type == "CM"]
        td_tp_indices = [idx for idx in cours_indices if modele.cours[idx].type in ("TD", "TP")]

        # Gestion intra-semaine si CM et TD/TP présents dans la semaine
        if cms_indices and td_tp_indices:
            for id_cm in cms_indices:
                cm = modele.cours[id_cm]
                duree_cm = duree_en_creneaux(cm.duree)

                # Variables ou constantes de placement pour le CM
                if id_cm in cours_fixes_dict:
                    j_cm, s_cm = cours_fixes_dict[id_cm]
                    debut_cm: Any = j_cm * CRANEAUX_COUNT + s_cm
                    place_cm_var: cp_model.IntVar | None = None
                else:
                    vars_cm = modele.course_assignments[id_cm]
                    if not vars_cm:
                        continue
                    place_cm_var = modele.model.NewBoolVar(f"est_place_cm_{cm.id}")
                    modele.model.Add(place_cm_var == sum(vars_cm))
                    debut_cm = sum(
                        var * (id_jour * CRANEAUX_COUNT + start_idx)
                        for (
                            idc,
                            id_jour,
                            start_idx,
                        ), vars_list in modele.course_day_start_map.items()
                        if idc == id_cm
                        for var in vars_list
                    )

                fin_cm = debut_cm + duree_cm

                for id_td in td_tp_indices:
                    td = modele.cours[id_td]
                    if id_td in cours_fixes_dict:
                        j_td, s_td = cours_fixes_dict[id_td]
                        debut_td: Any = j_td * CRANEAUX_COUNT + s_td
                        place_td_var: cp_model.IntVar | None = None
                    else:
                        vars_td = modele.course_assignments[id_td]
                        if not vars_td:
                            continue
                        place_td_var = modele.model.NewBoolVar(f"est_place_td_{td.id}")
                        modele.model.Add(place_td_var == sum(vars_td))
                        debut_td = sum(
                            var * (id_jour * CRANEAUX_COUNT + start_idx)
                            for (
                                idc,
                                id_jour,
                                start_idx,
                            ), vars_list in modele.course_day_start_map.items()
                            if idc == id_td
                            for var in vars_list
                        )

                    # violation = 1 si le TD commence avant la fin du CM
                    violation = modele.model.NewBoolVar(f"inversion_ordre_cm_{cm.id}_td_{td.id}")
                    enforce_conditions: list[Any] = [violation.Not()]
                    if place_cm_var is not None:
                        enforce_conditions.append(place_cm_var)
                    if place_td_var is not None:
                        enforce_conditions.append(place_td_var)

                    modele.model.Add(fin_cm <= debut_td).OnlyEnforceIf(enforce_conditions)
                    modele.penalites.cm_avant_td_tp.append(violation)

        # 2. D'une semaine à l'autre :
        # Si la ressource a des TD/TP en semaine courante mais AUCUN CM en semaine courante,
        # et que le CM de cette ressource est prévu/reporté dans une semaine future (cm_futurs).
        if not cms_indices and td_tp_indices and cm_futurs and ressource_id in cm_futurs:
            for id_td in td_tp_indices:
                td = modele.cours[id_td]
                violation_inter = modele.model.NewBoolVar(f"cm_futur_violation_slot_{td.id}")
                if id_td in cours_fixes_dict:
                    modele.model.Add(violation_inter == 1)
                else:
                    vars_td = modele.course_assignments[id_td]
                    if not vars_td:
                        continue
                    modele.model.Add(violation_inter == sum(vars_td))
                modele.penalites.cm_avant_td_tp.append(violation_inter)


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

    inversions = 0
    total_verifications = 0

    for evts in events_par_ressource.values():
        cms = [e for e in evts if e.get("type") == "CM"]
        td_tps = [e for e in evts if e.get("type") in ("TD", "TP")]

        if not cms or not td_tps:
            continue

        for cm in cms:
            cm_jour = cm.get("dayIndex", 0)
            cm_fin = cm.get("endTime", "00:00")
            for td in td_tps:
                total_verifications += 1
                td_jour = td.get("dayIndex", 0)
                td_debut = td.get("startTime", "00:00")

                # Est-ce que le CM finit avant ou en même temps que le début du TD/TP ?
                # Ordre chronologique dans la semaine : (jour, heure)
                cm_chrono = (cm_jour, cm_fin)
                td_chrono = (td_jour, td_debut)

                if cm_chrono > td_chrono:
                    inversions += 1
                    c_td = cours_by_slot.get(td.get("slotId"))
                    code_td = c_td.code if c_td else f"Slot {td.get('slotId')}"
                    msg = (
                        f"[Ordre CM/TD/TP] Inversion pédagogique : {code_td} ({td.get('type')}) "
                        f"est placé le {jours[td_jour].value} à {td_debut} avant le CM "
                        f"le {jours[cm_jour].value} à {cm.get('startTime')}."
                    )
                    messages.append(msg)
                    print(msg)

    if inversions > 0:
        bilan = f"[Ordre CM/TD/TP] Bilan : {inversions} inversion(s) constatée(s) sur {total_verifications} paires."
    else:
        bilan = f"[Ordre CM/TD/TP] Bilan : ordre respecté pour l'ensemble des {total_verifications} paires CM -> TD/TP."
    messages.append(bilan)
    print(bilan)
    return messages
