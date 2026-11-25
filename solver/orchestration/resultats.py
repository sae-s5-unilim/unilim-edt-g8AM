"""La solution de CP-SAT traduite en événements (cours placés) et en erreurs (cours non placés)."""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from typing import Any

from ortools.sat.python import cp_model

from models.cours import Cours
from models.enseignant import Enseignant
from models.groupe import TypeGroupe
from models.salle import Salle
from optimisation.eviter_trous import (
    analyser_trous_enseignants,
    analyser_trous_groupes,
    est_eviter_trous_active,
    est_eviter_trous_enseignant_active,
)
from optimisation.ordre_cm_td_tp import analyser_ordre_cm_td_tp, est_ordre_cm_td_tp_active
from optimisation.regrouper_jours_enseignant import (
    analyser_jours_presence_enseignants,
    est_regroupement_actif,
)
from orchestration.diagnostics import charges_enseignants, diagnostiquer_cours
from orchestration.grille import (
    HORAIRE_TO_INDEX,
    creneaux,
    duree_en_creneaux,
    heure_fin,
    heure_fin_bornee,
    jours,
)
from orchestration.indisponibilites import Indisponibilites
from orchestration.modele import CoursFixe, ModeleEdt
from orchestration.options import Options
from orchestration.preferences import calculer_scores_preferences
from planning.autonomie import peut_etre_en_autonomie
from salles.jumelage import CODE_JUMELAGE
from salles.stabilite_enseignant import (
    analyser_changements_salles_enseignants,
    est_stabilite_active,
)
from salles.stabilite_groupe import analyser_changements_salles_groupes, est_stabilite_groupe_active

# Trace de mise au point : un fichier n'est écrit que si SOLVER_DEBUG_FILE le demande.
# L'ancien solveur écrivait « edt.json » à chaque résolution, dans son dossier courant.
FILE_NAME = os.environ.get("SOLVER_DEBUG_FILE", "")


def evenement(
    c: Cours,
    id_jour: int,
    debut: str,
    fin: str,
    salle_ids: list[int],
    enseignants: list[Enseignant] | None = None,
) -> dict[str, Any]:
    """Cours placé, au format attendu par `writer.py`."""
    promotion_id = None
    group_id = None
    subgroup_id = None

    # Déterminer la hiérarchie groupe/sous-groupe depuis les groupes du cours
    if c.groupes:
        # Prendre le premier groupe (normalement il ne devrait y en avoir qu'un)
        groupe = c.groupes[0]

        if groupe.type == TypeGroupe.SOUS_GROUPE:
            subgroup_id = groupe.id
            group_id = groupe.group_id
            promotion_id = groupe.promotion_id
        elif groupe.type == TypeGroupe.GROUPE:
            group_id = groupe.id
            promotion_id = groupe.promotion_id
        elif groupe.type == TypeGroupe.PROMOTION:
            promotion_id = groupe.id

    ens_list = enseignants if enseignants is not None else c.enseignants
    # Placé sans enseignant : en autonomie, cochée à la main ou décidée par la génération
    en_autonomie = not ens_list and (c.is_autonomous or peut_etre_en_autonomie(c))

    return {
        "slotId": c.id,  # Gardé pour compatibilité/debug
        "teacherIds": [ens.id for ens in ens_list],
        "roomIds": salle_ids,
        "startTime": debut,
        "endTime": fin,
        "dayIndex": id_jour,
        # Nouvelles informations complètes
        "promotionId": promotion_id,
        "groupId": group_id,
        "subgroupId": subgroup_id,
        "teachingId": c.matiere.id if hasattr(c.matiere, "id") else None,
        "duration": c.duree,
        "type": c.type,
        "isNeutralized": getattr(c, "is_neutralized", False),
        "isEvaluation": getattr(c, "is_evaluation", False),
        "isReplaced": getattr(c, "is_replaced", False),
        "isAutonomous": en_autonomie,
    }


def erreur(c: Cours, code: str, reason: str, **champs_vides: None) -> dict[str, Any]:
    """Cours non placé. `champs_vides` : champs d'un événement renvoyés à None (roomIds…)."""
    return {
        "slotId": c.id,
        "courseCode": c.code,
        "group": c.nom_groupe,
        "teacherIds": [e.id for e in c.enseignants],
        **champs_vides,
        "status": "UNSCHEDULED",
        "code": code,
        "reason": reason,
    }


# Statut CP-SAT -> (nom enregistré, libellé affiché)
_STATUTS: tuple[tuple[Any, str, str], ...] = (
    (cp_model.OPTIMAL, "OPTIMAL", "optimal"),
    (cp_model.FEASIBLE, "FEASIBLE", "meilleur trouvé dans le temps imparti"),
    (cp_model.INFEASIBLE, "INFEASIBLE", "aucune solution"),
    (cp_model.UNKNOWN, "TIMEOUT", "aucune solution"),
)


def _nom_statut(status: Any) -> tuple[str, str]:
    for valeur, nom, libelle in _STATUTS:
        if status == valeur:
            return nom, libelle
    return "UNKNOWN", "aucune solution"


@dataclass(frozen=True)
class _Resolution:
    """Ce qu'il faut pour expliquer un cours non placé après une résolution."""

    modele: ModeleEdt
    status: Any
    salles: list[Salle]
    indispos: Indisponibilites
    options: Options
    charges: dict[int, float]
    duration_seconds: float

    def motif_non_place(self, c: Cours) -> tuple[str, str]:
        code, reason = diagnostiquer_cours(
            c,
            self.salles,
            self.indispos,
            self.options,
            self.charges,
            self.modele.pause_indices,
            self.modele.pause_creneaux,
        )
        # Éviter de présenter un timeout comme un conflit global
        if self.status == cp_model.UNKNOWN and code == "GLOBAL_CONFLICT":
            code = "TIMEOUT"
            reason = f"{c.id} ({c.nom_groupe}) : Le solveur a dépassé le temps imparti ({self.duration_seconds}s) sans trouver de solution admissible."
        elif self.status == cp_model.INFEASIBLE and code == "GLOBAL_CONFLICT":
            code = "INFEASIBLE"
            reason = f"{c.id} ({c.nom_groupe}) : Contraintes insolubles (aucune combinaison admissible n'existe)."
        return code, reason


def _analyser_solution(
    edt_json: list[dict[str, Any]], modele: ModeleEdt, salles: list[Salle], options: Options
) -> None:
    """Bilans des préférences actives, écrits dans les journaux du worker."""
    cours = modele.cours
    if est_stabilite_active(options):
        analyser_changements_salles_enseignants(edt_json, cours, salles)
    if est_stabilite_groupe_active(options):
        analyser_changements_salles_groupes(edt_json, cours, salles)
    if options.pref_17_19h:
        analyser_cours_tardifs(edt_json, cours)
    if est_eviter_trous_active(options):
        analyser_trous_groupes(edt_json, cours, modele.pause_indices)
    if est_eviter_trous_enseignant_active(options):
        analyser_trous_enseignants(edt_json, cours, modele.pause_indices)
    if est_ordre_cm_td_tp_active(options):
        analyser_ordre_cm_td_tp(edt_json, cours)
    if est_regroupement_actif(options):
        analyser_jours_presence_enseignants(edt_json, cours)


def _objectif(solver: cp_model.CpSolver) -> float | None:
    try:
        return float(solver.ObjectiveValue())
    except Exception:
        return None


def _erreurs_sans_solution(resolution: _Resolution, cours_places: set[int]) -> list[dict[str, Any]]:
    """Aucune solution : chaque cours à placer reçoit son diagnostic."""
    modele = resolution.modele
    fixed_course_ids = modele.fixed_course_ids
    cours_places.update(fixed_course_ids)

    errors: list[dict[str, Any]] = []
    for id_cours, c in enumerate(modele.cours):
        # Ignorer les cours déjà placés (fixés), et ceux déjà expliqués par le jumelage
        if id_cours in fixed_course_ids or id_cours in modele.jumelage_motifs:
            continue
        code, reason = resolution.motif_non_place(c)
        errors.append(
            erreur(c, code, reason, roomIds=None, startTime=None, endTime=None, dayIndex=None)
        )
        cours_places.add(id_cours)
    return errors


def _erreurs_jumelage(modele: ModeleEdt, cours_places: set[int]) -> list[dict[str, Any]]:
    """Cours jumelés impossibles à placer : motif connu avant même la résolution."""
    errors: list[dict[str, Any]] = []
    for id_cours, motif in modele.jumelage_motifs.items():
        c = modele.cours[id_cours]
        cours_places.add(id_cours)
        print(f"Cours non placé (jumelage) : {c.id} - {c.code} ({c.nom_groupe}) : {motif}")
        errors.append(erreur(c, CODE_JUMELAGE, f"{c.id} ({c.nom_groupe}) : {motif}"))
    return errors


def _erreurs_non_places(resolution: _Resolution, cours_places: set[int]) -> list[dict[str, Any]]:
    """Les cours que la solution laisse de côté, avec un diagnostic précis."""
    errors: list[dict[str, Any]] = []
    for id_cours, c in enumerate(resolution.modele.cours):
        if id_cours not in cours_places:
            print(f"Cours non placé : {c.id} - {c.code} ({c.nom_groupe})")
            code, reason = resolution.motif_non_place(c)
            errors.append(erreur(c, code, reason))
    return errors


def lire_resultat(
    modele: ModeleEdt,
    solver: cp_model.CpSolver,
    status: Any,
    salles: list[Salle],
    indispos: Indisponibilites,
    options: Options,
    duration_seconds: float = 0.0,
) -> dict[str, Any]:
    edt_json: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []
    cours_places: set[int] = set()  # Pour tracker les cours qui ont été placés
    resolution = _Resolution(
        modele,
        status,
        salles,
        indispos,
        options,
        charges_enseignants(modele.cours),
        duration_seconds,
    )
    status_name, status_label = _nom_statut(status)

    objective_value: float | None = None
    preference_scores: dict[str, Any] = {}

    if status in [cp_model.OPTIMAL, cp_model.FEASIBLE]:
        edt_json.extend(_evenements_une_salle(modele, solver, salles, cours_places))
        edt_json.extend(_evenements_jumeles(modele, solver, cours_places))
        edt_json.extend(_evenements_fixes(modele, cours_places))
        _analyser_solution(edt_json, modele, salles, options)
        objective_value = _objectif(solver)
        preference_scores = calculer_scores_preferences(modele, solver, options)
    else:
        errors.extend(_erreurs_sans_solution(resolution, cours_places))

    errors.extend(_erreurs_jumelage(modele, cours_places))
    errors.extend(_erreurs_non_places(resolution, cours_places))

    return {
        "events": edt_json,
        "errors": errors,
        "status": status_name,
        "statusLabel": status_label,
        "duration": duration_seconds,
        "objectiveValue": objective_value,
        "preferenceScores": preference_scores,
    }


def _evenements_une_salle(
    modele: ModeleEdt, solver: cp_model.CpSolver, salles: list[Salle], cours_places: set[int]
) -> list[dict[str, Any]]:
    evenements: list[dict[str, Any]] = []
    for (id_cours, id_jour, start, salle_numero, ens_tuple), var in modele.start_vars.items():
        if solver.Value(var) != 1:
            continue
        c: Cours = modele.cours[id_cours]
        cours_places.add(id_cours)

        debut = creneaux[start]
        fin = heure_fin(start, duree_en_creneaux(c.duree))
        enseignants_choisis = list(ens_tuple)
        noms = (
            [e.nom_complet() for e in enseignants_choisis]
            if enseignants_choisis
            else c.nom_enseignants
        )
        print(
            f"({c.code} - {c.nom_groupe}, "
            f"{c.effectif} pers) avec {noms} -> "
            f"{jours[id_jour].value} {debut}-{fin} ({salle_numero})"
        )

        # Trouver l'ID de la salle à partir de son numéro
        salle_obj = next((s for s in salles if s.numero == salle_numero), None)
        salle_id = salle_obj.id if salle_obj else None

        evenements.append(
            evenement(c, id_jour, debut, fin, [salle_id] if salle_id else [], enseignants_choisis)
        )
    return evenements


def _evenements_jumeles(
    modele: ModeleEdt, solver: cp_model.CpSolver, cours_places: set[int]
) -> list[dict[str, Any]]:
    """Cours jumelés : un seul événement, qui porte toutes ses salles."""
    evenements: list[dict[str, Any]] = []
    for (id_cours, id_jour, start, ens_tuple), (
        depart,
        salles_choisies,
    ) in modele.jumelage_vars.items():
        if solver.Value(depart) != 1:
            continue
        c = modele.cours[id_cours]
        cours_places.add(id_cours)
        salles_prises = [s for s, var_salle in salles_choisies if solver.Value(var_salle) == 1]

        debut = creneaux[start]
        fin = heure_fin(start, duree_en_creneaux(c.duree))
        enseignants_choisis = list(ens_tuple)
        noms = (
            [e.nom_complet() for e in enseignants_choisis]
            if enseignants_choisis
            else c.nom_enseignants
        )
        print(
            f"({c.code} - {c.nom_groupe}, "
            f"{c.effectif} pers) avec {noms} -> "
            f"{jours[id_jour].value} {debut}-{fin} (jumelé : {', '.join(s.numero for s in salles_prises)})"
        )

        evenements.append(
            evenement(c, id_jour, debut, fin, [s.id for s in salles_prises], enseignants_choisis)
        )
    return evenements


def _evenements_fixes(modele: ModeleEdt, cours_places: set[int]) -> list[dict[str, Any]]:
    """Les cours déjà placés sont rendus tels quels, marqués `isFixed`."""
    evenements: list[dict[str, Any]] = []
    for fixed in modele.fixed_courses:
        cours_places.add(fixed.id_cours)
        evenement_fixe = _evenement_fixe(fixed)
        if evenement_fixe is not None:
            evenements.append(evenement_fixe)
    return evenements


def _evenement_fixe(fixed: CoursFixe) -> dict[str, Any] | None:
    c = fixed.cours
    start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
    if start_idx is None:
        return None

    fin = heure_fin_bornee(start_idx, duree_en_creneaux(c.duree))
    print(
        f"(Cours fixé: {c.code} - {c.nom_groupe}, "
        f"{c.effectif} pers) avec {c.nom_enseignants} -> "
        f"{jours[fixed.id_jour].value} {fixed.heure_debut}-{fin}"
    )

    # Les salles déjà assignées au cours
    salle_ids = [s.id for s in c.salles_requises] if c.salles_requises else []
    return {**evenement(c, fixed.id_jour, fixed.heure_debut, fin, salle_ids), "isFixed": True}


def ecrire_trace(resultat: dict[str, Any]) -> None:
    """Écrit le résultat dans SOLVER_DEBUG_FILE, quand la variable d'environnement est renseignée."""
    if FILE_NAME:
        with open(FILE_NAME, "w", encoding="utf-8") as f:
            json.dump(resultat, f, ensure_ascii=False, indent=4)
        print(f"Résultats sauvegardés dans {FILE_NAME}")


def analyser_cours_tardifs(
    events: list[dict[str, Any]],
    cours: list[Cours],
) -> list[str]:
    """
    Rapporte les cours placés sur la plage 17h30-19h30 et produit un bilan best-effort.
    """
    messages: list[str] = []
    cours_by_id = {c.id: c for c in cours}
    tardifs_events = [e for e in events if e.get("endTime", "") > "17:30"]

    for evt in tardifs_events:
        day_idx = evt.get("dayIndex", 0)
        jour_nom = jours[day_idx].value if day_idx < len(jours) else f"Jour {day_idx}"
        c = cours_by_id.get(evt.get("slotId"))
        c_nom = f"{c.code} ({c.nom_groupe})" if c else f"Slot {evt.get('slotId')}"
        msg = (
            f"[Créneaux tardifs] Cours placé en fin de journée : {c_nom} le {jour_nom} "
            f"de {evt.get('startTime')} à {evt.get('endTime')}."
        )
        messages.append(msg)
        print(msg)

    if tardifs_events:
        bilan = f"[Créneaux tardifs] Bilan best-effort : {len(tardifs_events)} cours placé(s) en fin de journée (17h30-19h30)."
    else:
        bilan = "[Créneaux tardifs] Bilan best-effort : 0 cours placé en fin de journée (aucun débordement sur 17h30-19h30)."
    messages.append(bilan)
    print(bilan)

    return messages
