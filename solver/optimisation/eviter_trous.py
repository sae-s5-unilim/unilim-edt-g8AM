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


def _trous_par_entite_jour(
    modele: ModeleEdt, occupation: Occupation, tolerance_creneaux: int = 0
) -> Iterator[tuple[Any, int, Any]]:
    """
    Calcule, pour chaque (entité, jour) d'une occupation (groupe ou enseignant), les créneaux
    encadrés par des cours de l'entité ce jour-là mais non occupés : des trous. Produit un triplet
    (entité, jour, variable de trou) par créneau de trou au-delà de `tolerance_creneaux` ; chaque
    variable vaut 1 si ce créneau dépasse la tolérance dans la solution retenue.
    """
    for (entite, id_jour), slot_vars in occupation.items():
        # Vérifier si cette entité a au moins un cours potentiel ce jour-là
        a_un_creneau_possible = any(len(vars_in_slot) > 0 for vars_in_slot in slot_vars)
        if not a_un_creneau_possible:
            continue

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

        # actif_avant[t] = 1 s'il y a un cours au créneau t ou avant
        actif_avant: list[Any] = []
        for t in range(CRANEAUX_COUNT):
            if t == 0:
                actif_avant.append(occ_vars[0])
            else:
                prefix = modele.model.NewBoolVar(f"act_av_{entite}_{id_jour}_{t}")
                modele.model.AddMaxEquality(prefix, [actif_avant[t - 1], occ_vars[t]])
                actif_avant.append(prefix)

        # actif_apres[t] = 1 s'il y a un cours au créneau t ou après
        actif_apres: list[Any] = [None] * CRANEAUX_COUNT
        for t in range(CRANEAUX_COUNT - 1, -1, -1):
            if t == CRANEAUX_COUNT - 1:
                actif_apres[t] = occ_vars[t]
            else:
                suffix = modele.model.NewBoolVar(f"act_ap_{entite}_{id_jour}_{t}")
                modele.model.AddMaxEquality(suffix, [actif_apres[t + 1], occ_vars[t]])
                actif_apres[t] = suffix

        # Un créneau t est un trou si :
        # - t n'est pas dans la pause déjeuner
        # - il est encadré par des cours : actif_avant[t - 1] == 1 et actif_apres[t + 1] == 1
        # - il n'est pas occupé : occ_vars[t] == 0
        # Quand tolerance_creneaux > 0, seuls les créneaux qui prolongent un trou contigu au-delà
        # de cette tolérance sont pénalisés (la pause déjeuner coupe le segment).
        consecutifs: list[Any] = []
        for t in range(1, CRANEAUX_COUNT - 1):
            if t in modele.pause_indices:
                consecutifs.clear()
                continue

            dans_plage = modele.model.NewBoolVar(f"plage_{entite}_{id_jour}_{t}")
            modele.model.AddMinEquality(dans_plage, [actif_avant[t - 1], actif_apres[t + 1]])

            trou_var = modele.model.NewBoolVar(f"trou_{entite}_{id_jour}_{t}")
            # trou_var = 1 <=> dans_plage == 1 et non(occ_vars[t]) == 1
            modele.model.AddMinEquality(trou_var, [dans_plage, occ_vars[t].Not()])

            if tolerance_creneaux <= 0:
                yield entite, id_jour, trou_var
            else:
                consecutifs.append(trou_var)
                if len(consecutifs) > tolerance_creneaux:
                    excedent_var = modele.model.NewBoolVar(f"trou_exc_{entite}_{id_jour}_{t}")
                    modele.model.AddMinEquality(
                        excedent_var, consecutifs[-(tolerance_creneaux + 1) :]
                    )
                    yield entite, id_jour, excedent_var


def est_eviter_trous_active(options: Options) -> bool:
    """Indique si la préférence d'évitement des trous pour les groupes est activée."""
    return bool(getattr(options, "pref_eviter_trous", False))


def ajouter_penalites_eviter_trous(modele: ModeleEdt, options: Options) -> None:
    """Construit les variables de pénalité de trous pour chaque groupe et chaque jour."""
    if not est_eviter_trous_active(options):
        return
    for _groupe_nom, _id_jour, trou_var in _trous_par_entite_jour(
        modele, modele.group_time_usage, options.trou_tolere_creneaux
    ):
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
        modele, modele.teacher_time_usage, options.trou_tolere_creneaux
    ):
        enseignant = enseignant_par_code.get(teacher_code)
        if enseignant is None:
            continue
        modele.penalites.trous_enseignants.append(poids_trous(enseignant) * trou_var)


def analyser_trous_groupes(
    events: list[dict[str, Any]],
    cours: list[Cours],
    pause_indices: set[int] = PAUSE_INDICES,
) -> list[str]:
    """
    Rapporte les trous constatés dans l'emploi du temps des groupes et produit un bilan best-effort.
    """
    messages: list[str] = []
    cours_by_id = {c.id: c for c in cours}

    # Indexer par (groupe, dayIndex) la liste des créneaux occupés
    occupation: defaultdict[tuple[str, int], set[int]] = defaultdict(set)

    for evt in events:
        day_idx = evt.get("dayIndex")
        if day_idx is None:
            continue
        c = cours_by_id.get(evt.get("slotId"))
        if not c:
            continue
        start_idx = evt.get("startIndex")
        duration = evt.get(
            "duration"
        )  # en nombre de créneaux ou calculer depuis startTime / endTime
        if start_idx is None:
            continue
        duree_creneaux = duration if duration is not None else duree_en_creneaux(c.duree)

        groupes_cours: set[str] = set()
        for g in c.groupes:
            groupes_cours.add(g.nom)
            for sg in g.get_all_sous_groupes():
                groupes_cours.add(sg.nom)

        for g_nom in groupes_cours:
            for s in range(start_idx, start_idx + duree_creneaux):
                occupation[(g_nom, day_idx)].add(s)

    total_trous = 0
    details_par_groupe_jour: list[str] = []

    for (g_nom, day_idx), slots_occupes in sorted(occupation.items()):
        if len(slots_occupes) < 2:
            continue
        min_slot = min(slots_occupes)
        max_slot = max(slots_occupes)

        trous_slots = [
            s
            for s in range(min_slot + 1, max_slot)
            if s not in slots_occupes and s not in pause_indices
        ]

        if trous_slots:
            total_trous += len(trous_slots)
            jour_nom = jours[day_idx].value if day_idx < len(jours) else f"Jour {day_idx}"
            heures_str = f"{len(trous_slots) * 0.5:.1f}".rstrip("0").rstrip(".")
            msg = (
                f"[Trous groupes] Groupe {g_nom} le {jour_nom} : {heures_str}h de trou "
                f"({len(trous_slots)} créneau(x) libre(s) entre premier et dernier cours)."
            )
            details_par_groupe_jour.append(msg)
            print(msg)

    messages.extend(details_par_groupe_jour)
    if total_trous > 0:
        bilan = f"[Trous groupes] Bilan best-effort : {total_trous} créneau(x) de 30 min de trou constatés pour les groupes."
    else:
        bilan = "[Trous groupes] Bilan best-effort : 0 trou dans la journée des groupes (journées compactes)."

    messages.append(bilan)
    print(bilan)
    return messages


def analyser_trous_enseignants(
    events: list[dict[str, Any]],
    cours: list[Cours],
    pause_indices: set[int] = PAUSE_INDICES,
) -> list[str]:
    """
    Rapporte les trous constatés dans l'emploi du temps de chaque enseignant et produit un bilan
    best-effort.
    """
    messages: list[str] = []
    cours_by_id = {c.id: c for c in cours}
    enseignants: dict[int, Enseignant] = {}
    for c in cours:
        for e in [*c.enseignants, *(c.enseignants_possibles or [])]:
            enseignants[e.id] = e

    # Indexer par (teacher_id, dayIndex) la liste des créneaux occupés
    occupation: defaultdict[tuple[int, int], set[int]] = defaultdict(set)

    for evt in events:
        day_idx = evt.get("dayIndex")
        if day_idx is None:
            continue
        start_idx = evt.get("startIndex")
        if start_idx is None:
            continue
        c = cours_by_id.get(evt.get("slotId"))
        duration = evt.get("duration")
        duree_creneaux = (
            duration if duration is not None else (duree_en_creneaux(c.duree) if c else 1)
        )

        for teacher_id in evt.get("teacherIds", []):
            for s in range(start_idx, start_idx + duree_creneaux):
                occupation[(teacher_id, day_idx)].add(s)

    total_trous = 0
    details_par_enseignant_jour: list[str] = []

    for (teacher_id, day_idx), slots_occupes in sorted(occupation.items()):
        if len(slots_occupes) < 2:
            continue
        min_slot = min(slots_occupes)
        max_slot = max(slots_occupes)

        trous_slots = [
            s
            for s in range(min_slot + 1, max_slot)
            if s not in slots_occupes and s not in pause_indices
        ]

        if trous_slots:
            total_trous += len(trous_slots)
            ens = enseignants.get(teacher_id)
            nom = ens.nom_complet() if ens else f"Enseignant {teacher_id}"
            jour_nom = jours[day_idx].value if day_idx < len(jours) else f"Jour {day_idx}"
            heures_str = f"{len(trous_slots) * 0.5:.1f}".rstrip("0").rstrip(".")
            msg = (
                f"[Trous enseignants] {nom} le {jour_nom} : {heures_str}h de trou "
                f"({len(trous_slots)} créneau(x) libre(s) entre premier et dernier cours)."
            )
            details_par_enseignant_jour.append(msg)
            print(msg)

    messages.extend(details_par_enseignant_jour)
    if total_trous > 0:
        bilan = f"[Trous enseignants] Bilan best-effort : {total_trous} créneau(x) de 30 min de trou constatés pour les enseignants."
    else:
        bilan = "[Trous enseignants] Bilan best-effort : 0 trou dans la journée des enseignants (journées compactes)."

    messages.append(bilan)
    print(bilan)
    return messages
