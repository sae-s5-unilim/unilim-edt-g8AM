"""
Regrouper les cours d'un enseignant sur le moins de jours possible.

Cette règle est une préférence flexible :
- Pour chaque enseignant et chaque jour, une variable « présent » vaut 1 s'il a au moins un cours
  ce jour-là ; chaque jour de présence est pénalisé.
- Un intervenant extérieur (statut CONTRACTOR, vacataire) vient spécialement pour ses cours : ses
  jours de présence coûtent plus cher que ceux d'un enseignant permanent.
- Les cours déjà placés comptent : un jour où l'enseignant vient déjà ne coûte rien de plus, le
  solveur a donc intérêt à y mettre ses autres cours.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any, DefaultDict, Dict, List, Set

from models.cours import Cours
from models.enseignant import Enseignant
from orchestration.grille import jours
from orchestration.modele import ModeleEdt
from orchestration.options import Options

# Pénalité par jour de présence d'un enseignant permanent : un jour évité vaut un peu plus que six
# demi-heures de trou pour un groupe (6 × 8).
POIDS_JOUR_PRESENCE = 50
# Pénalité par jour de présence, selon le statut, quand elle diffère de POIDS_JOUR_PRESENCE. Pour un
# vacataire, un jour évité vaut plus qu'une demi-heure après 17h30 (100).
POIDS_JOUR_PRESENCE_PAR_STATUT: Dict[str, int] = {"CONTRACTOR": 120}


def poids_jour_presence(enseignant: Enseignant) -> int:
    return POIDS_JOUR_PRESENCE_PAR_STATUT.get(enseignant.status, POIDS_JOUR_PRESENCE)


def est_regroupement_actif(options: Options) -> bool:
    return options.pref_teacher_few_days


def _variables_distinctes(slot_vars: List[List[Any]]) -> List[Any]:
    """Les variables d'une journée d'occupation, sans doublon (un cours couvre plusieurs créneaux)."""
    vues: Dict[int, Any] = {}
    for vars_in_slot in slot_vars:
        for var in vars_in_slot:
            vues.setdefault(var.Index(), var)
    return list(vues.values())


def ajouter_penalites_jours_presence(modele: ModeleEdt, options: Options) -> None:
    """Crée une variable « présent » par enseignant et par jour où il peut avoir cours."""
    if not est_regroupement_actif(options):
        return

    enseignant_par_code = {e.code: e for e in modele.all_teachers.values()}
    for (teacher_code, id_jour), slot_vars in modele.teacher_time_usage.items():
        enseignant = enseignant_par_code.get(teacher_code)
        if enseignant is None:
            continue
        cours_du_jour = _variables_distinctes(slot_vars)
        if not cours_du_jour:
            continue
        present = modele.model.NewBoolVar(f"present_{teacher_code}_{id_jour}")
        # Seulement « au moins » : l'objectif minimise, il met donc present à 0 dès qu'aucun
        # cours ne l'oblige à 1. L'égalité ajouterait des contraintes sans rien changer.
        for var in cours_du_jour:
            modele.model.Add(present >= var)
        modele.penalites.jours_presence_enseignant.append(poids_jour_presence(enseignant) * present)


def analyser_jours_presence_enseignants(events: List[Dict[str, Any]], cours: List[Cours]) -> List[str]:
    """Rapporte, pour chaque enseignant, les jours où il a cours dans l'emploi du temps produit."""
    enseignants: Dict[int, Enseignant] = {}
    for c in cours:
        for e in [*c.enseignants, *(c.enseignants_possibles or [])]:
            enseignants[e.id] = e

    jours_par_enseignant: DefaultDict[int, Set[int]] = defaultdict(set)
    for evt in events:
        day_idx = evt.get("dayIndex")
        if day_idx is None:
            continue
        for teacher_id in evt.get("teacherIds", []):
            if teacher_id in enseignants:
                jours_par_enseignant[teacher_id].add(day_idx)

    messages: List[str] = []
    total_jours = 0
    for teacher_id, jours_presents in sorted(jours_par_enseignant.items()):
        total_jours += len(jours_presents)
        ens = enseignants[teacher_id]
        vacataire = " (vacataire)" if ens.status == "CONTRACTOR" else ""
        noms_jours = ", ".join(jours[d].value for d in sorted(jours_presents) if d < len(jours))
        msg = (
            f"[Jours enseignants] {ens.nom_complet()}{vacataire} : "
            f"{len(jours_presents)} jour(s) de présence ({noms_jours})."
        )
        messages.append(msg)
        print(msg)

    bilan = (
        f"[Jours enseignants] Bilan : {total_jours} jour(s) de présence pour "
        f"{len(jours_par_enseignant)} enseignant(s)."
    )
    messages.append(bilan)
    print(bilan)
    return messages
