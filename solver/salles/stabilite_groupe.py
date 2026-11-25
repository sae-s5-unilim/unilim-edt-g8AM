"""
Continuité et stabilité des salles pour un groupe d'étudiants.

Cette règle est une préférence flexible (soft constraint / best-effort) :
- Elle cherche à maintenir un groupe d'étudiants (par exemple un groupe de TD ayant TD puis SAE)
  dans la même salle lorsqu'il a plusieurs cours consécutifs dans la même journée.
- Si le maintien dans la même salle est impossible ou défavorable (capacité insuffisante,
  besoin de machines/ordinateurs, interdiction d'amphi pour TD/TP, ou salle requise par un autre
  groupe ayant des besoins prioritaires), le groupe change de salle sans faire échouer
  la génération (« fait sans »).
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from ortools.sat.python import cp_model

from models.cours import Cours
from models.salle import Salle
from orchestration.grille import CRANEAUX_COUNT, HORAIRE_TO_INDEX, duree_en_creneaux, jours
from orchestration.modele import ModeleEdt
from orchestration.options import Options

# Pénalité lorsqu'un groupe change de salle entre deux cours directement consécutifs le même jour
POIDS_CHANGEMENT_SALLE_GROUPE = 20


def est_stabilite_groupe_active(options: Options) -> bool:
    """Indique si la préférence de maintien dans la même salle pour un groupe est activée."""
    return bool(options.pref_group_same_room)


def ajouter_penalites_stabilite_groupe(modele: ModeleEdt, options: Options) -> None:
    """
    Construit les variables de pénalité de changement de salle pour chaque groupe
    sur des créneaux contigus d'une même journée.
    """
    if not est_stabilite_groupe_active(options):
        return

    # Indexation de la présence : (groupe_nom, id_jour, slot, salle_numero) -> liste des variables de départ
    presence: defaultdict[tuple[str, int, int, str], list[Any]] = defaultdict(list)

    # 1. Variables de cours à une salle
    for (id_cours, id_jour, start_idx, salle_numero, _ens), var in modele.start_vars.items():
        c = modele.cours[id_cours]
        duree = duree_en_creneaux(c.duree)
        for g in c.groupes:
            for s in range(start_idx, start_idx + duree):
                presence[(g.nom, id_jour, s, salle_numero)].append(var)

    # 2. Variables de cours jumelés
    for (id_cours, id_jour, start_idx, _ens), (
        _depart,
        salles_choisies,
    ) in modele.jumelage_vars.items():
        c = modele.cours[id_cours]
        duree = duree_en_creneaux(c.duree)
        for salle, var_salle in salles_choisies:
            for g in c.groupes:
                for s in range(start_idx, start_idx + duree):
                    presence[(g.nom, id_jour, s, salle.numero)].append(var_salle)

    # 3. Cours fixés (déjà placés dans la grille)
    for fixed in modele.fixed_courses:
        start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
        if start_idx is None:
            continue
        duree = duree_en_creneaux(fixed.cours.duree)
        for g in fixed.cours.groupes:
            for salle in fixed.cours.salles_requises or []:
                for s in range(start_idx, start_idx + duree):
                    presence[(g.nom, fixed.id_jour, s, salle.numero)].append(
                        modele.model.NewConstant(1)
                    )

    # Regrouper les salles possibles par (groupe_nom, id_jour, slot)
    grp_day_slots: defaultdict[tuple[str, int, int], set[str]] = defaultdict(set)
    for (grp_nom, id_jour, s, salle_numero), vars_list in presence.items():
        if vars_list:
            grp_day_slots[(grp_nom, id_jour, s)].add(salle_numero)

    # Création des pénalités de changement de salle entre slot s et slot s + 1
    for (grp_nom, id_jour, s), rooms_s in grp_day_slots.items():
        if s + 1 >= CRANEAUX_COUNT:
            continue
        rooms_s1 = grp_day_slots.get((grp_nom, id_jour, s + 1))
        if not rooms_s1:
            continue

        active_s_vars = [v for r in rooms_s for v in presence[(grp_nom, id_jour, s, r)]]
        active_s1_vars = [v for r in rooms_s1 for v in presence[(grp_nom, id_jour, s + 1, r)]]

        active_s = modele.model.NewBoolVar(f"grp_act_{grp_nom}_{id_jour}_{s}")
        modele.model.AddMaxEquality(active_s, active_s_vars)
        active_s1 = modele.model.NewBoolVar(f"grp_act_{grp_nom}_{id_jour}_{s + 1}")
        modele.model.AddMaxEquality(active_s1, active_s1_vars)

        consecutive = modele.model.NewBoolVar(f"grp_consec_{grp_nom}_{id_jour}_{s}")
        modele.model.AddBoolAnd([active_s, active_s1]).OnlyEnforceIf(consecutive)
        modele.model.AddBoolOr([active_s.Not(), active_s1.Not()]).OnlyEnforceIf(consecutive.Not())

        common_rooms = rooms_s.intersection(rooms_s1)
        if common_rooms:
            same_room_vars: list[cp_model.IntVar] = []
            for r in common_rooms:
                in_r_s = modele.model.NewBoolVar(f"grp_in_{grp_nom}_{id_jour}_{s}_{r}")
                modele.model.AddMaxEquality(in_r_s, presence[(grp_nom, id_jour, s, r)])
                in_r_s1 = modele.model.NewBoolVar(f"grp_in_{grp_nom}_{id_jour}_{s + 1}_{r}")
                modele.model.AddMaxEquality(in_r_s1, presence[(grp_nom, id_jour, s + 1, r)])

                same_r = modele.model.NewBoolVar(f"grp_same_{grp_nom}_{id_jour}_{s}_{r}")
                modele.model.AddBoolAnd([in_r_s, in_r_s1]).OnlyEnforceIf(same_r)
                modele.model.AddBoolOr([in_r_s.Not(), in_r_s1.Not()]).OnlyEnforceIf(same_r.Not())
                same_room_vars.append(same_r)

            has_same_room = modele.model.NewBoolVar(f"grp_has_same_{grp_nom}_{id_jour}_{s}")
            modele.model.AddMaxEquality(has_same_room, same_room_vars)
        else:
            has_same_room = modele.model.NewConstant(0)

        # Pénalité : 1 si le groupe a des cours consécutifs mais change de salle, 0 s'il reste dans la même salle
        changement = modele.model.NewBoolVar(f"grp_chgt_{grp_nom}_{id_jour}_{s}")
        modele.model.AddBoolAnd([consecutive, has_same_room.Not()]).OnlyEnforceIf(changement)
        modele.model.AddBoolOr([consecutive.Not(), has_same_room]).OnlyEnforceIf(changement.Not())
        modele.penalites.changement_salle_groupe.append(changement)


def analyser_changements_salles_groupes(
    events: list[dict[str, Any]],
    cours: list[Cours],
    salles: list[Salle],
) -> list[str]:
    """
    Parcourt les cours placés et produit un rapport textuel des continuités
    et des changements de salle pour chaque groupe ayant des cours consécutifs.
    """
    messages: list[str] = []
    cours_by_id = {c.id: c for c in cours}
    salles_by_id = {s.id: s.numero for s in salles}

    # Grouper les événements par groupe et par jour
    events_by_group_day: defaultdict[tuple[str, int], list[dict[str, Any]]] = defaultdict(list)
    for evt in events:
        day_idx = evt.get("dayIndex")
        if day_idx is None:
            continue
        c = cours_by_id.get(evt.get("slotId"))
        if not c:
            continue
        for g in c.groupes:
            events_by_group_day[(g.nom, day_idx)].append(evt)

    nb_conserves = 0
    nb_changes = 0

    for (grp_nom, day_idx), evts in events_by_group_day.items():
        if len(evts) < 2:
            continue
        # Trier par heure de début
        evts_tries = sorted(evts, key=lambda e: HORAIRE_TO_INDEX.get(e.get("startTime", ""), 0))
        jour_nom = jours[day_idx].value if day_idx < len(jours) else f"Jour {day_idx}"

        for i in range(len(evts_tries) - 1):
            e1 = evts_tries[i]
            e2 = evts_tries[i + 1]

            # Vérifier si les cours sont directement consécutifs
            if e1.get("endTime") == e2.get("startTime"):
                c1 = cours_by_id.get(e1.get("slotId"))
                c2 = cours_by_id.get(e2.get("slotId"))
                c1_nom = f"{c1.code} ({c1.nom_groupe})" if c1 else f"Slot {e1.get('slotId')}"
                c2_nom = f"{c2.code} ({c2.nom_groupe})" if c2 else f"Slot {e2.get('slotId')}"

                r1_ids = e1.get("roomIds", [])
                r2_ids = e2.get("roomIds", [])
                r1_noms = (
                    ", ".join(salles_by_id.get(rid, f"#{rid}") for rid in r1_ids) or "sans salle"
                )
                r2_noms = (
                    ", ".join(salles_by_id.get(rid, f"#{rid}") for rid in r2_ids) or "sans salle"
                )

                if set(r1_ids) == set(r2_ids) and r1_ids:
                    nb_conserves += 1
                    msg = (
                        f"[Stabilité salles groupes] Le groupe {grp_nom} conserve la salle {r1_noms} le {jour_nom} "
                        f"entre {c1_nom} ({e1.get('startTime')}-{e1.get('endTime')}) et {c2_nom} ({e2.get('startTime')}-{e2.get('endTime')})."
                    )
                else:
                    nb_changes += 1
                    msg = (
                        f"[Stabilité salles groupes] Changement de salle pour le groupe {grp_nom} le {jour_nom} à {e1.get('endTime')} : "
                        f"{r1_noms} ({c1_nom}) -> {r2_noms} ({c2_nom})."
                    )
                messages.append(msg)
                print(msg)

    if nb_conserves + nb_changes > 0:
        bilan = f"[Stabilité salles groupes] Bilan best-effort : {nb_conserves}/{nb_conserves + nb_changes} transition(s) maintenue(s) dans la même salle."
        messages.append(bilan)
        print(bilan)

    return messages
