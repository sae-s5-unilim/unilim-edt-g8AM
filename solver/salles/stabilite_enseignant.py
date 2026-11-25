"""
Stabilité et continuité des salles pour un enseignant :
Favorise le maintien d'un enseignant dans la même salle pour ses cours consécutifs (cours d'affilée).

Seuls les enseignants qui ont coché « Souhaite rester dans la même salle entre deux cours »
(`Enseignant.veut_meme_salle`) sont concernés : la préférence ne vise personne d'autre.

Règles métier :
1. Préférence flexible : si le solveur ne peut pas maintenir l'enseignant dans la même salle
   (conflit de salle, effectif nécessitant une autre capacité, ordinateurs requis, ou amphi
   non autorisé pour les TD/TP), l'enseignant change de salle sans bloquer la génération (« fait sans »).
2. Priorité absolue aux contraintes dures :
   - Capacité minimale respectée (USE_CONSTRAINT_ROOM_TOO_SMALL).
   - Postes informatiques respectés (USE_CONSTRAINT_ROOM_TOO_SMALL_PC).
   - Interdiction formelle des amphithéâtres pour les groupes de TD et TP.
   - Non-chevauchement des salles (une seule activité par salle au même moment).
3. Intégration dans la fonction objectif :
   - Pénalise les changements de salle entre créneaux consécutifs d'un même enseignant.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable
from typing import Any

from ortools.sat.python import cp_model

from models.cours import Cours
from models.enseignant import Enseignant
from models.salle import Salle
from orchestration.grille import CRANEAUX_COUNT, HORAIRE_TO_INDEX, duree_en_creneaux, jours
from orchestration.modele import ModeleEdt
from orchestration.options import Options

# Pénalité appliquée pour chaque changement de salle entre deux créneaux consécutifs d'un enseignant.
# Ce poids (20) est supérieur aux légères différences de surplus de capacité (quelques places),
# mais reste inférieur aux contraintes prioritaires (cours non placé = 10 000, amphi pour promo = 50).
POIDS_CHANGEMENT_SALLE_ENSEIGNANT = 20


def est_stabilite_active(options: Options) -> bool:
    """Vérifie si la préférence de continuité de salle pour les enseignants est activée."""
    return bool(getattr(options, "pref_teacher_same_room", False))


def enseignants_concernes(enseignants: Iterable[Enseignant]) -> set[int]:
    """Identifiants des enseignants qui souhaitent rester dans la même salle entre deux cours."""
    return {e.id for e in enseignants if e.veut_meme_salle}


def ajouter_penalites_stabilite_enseignant(modele: ModeleEdt, options: Options) -> None:
    """
    Construit les variables de pénalité de changement de salle pour chaque enseignant
    sur des créneaux contigus d'une même journée.
    """
    if not est_stabilite_active(options):
        return

    # Seuls les enseignants qui souhaitent rester dans la même salle sont concernés
    concernes = enseignants_concernes(modele.all_teachers.values())
    if not concernes:
        return

    # Indexation de la présence : (ens_id, id_jour, slot, salle_numero) -> liste des variables de départ associées
    presence: defaultdict[tuple[int, int, int, str], list[Any]] = defaultdict(list)

    # 1. Variables de cours à une salle
    for (id_cours, id_jour, start_idx, salle_numero, ens_tuple), var in modele.start_vars.items():
        c = modele.cours[id_cours]
        duree = duree_en_creneaux(c.duree)
        for ens in ens_tuple:
            for s in range(start_idx, start_idx + duree):
                presence[(ens.id, id_jour, s, salle_numero)].append(var)

    # 2. Variables de cours jumelés
    for (id_cours, id_jour, start_idx, ens_tuple), (
        _depart,
        salles_choisies,
    ) in modele.jumelage_vars.items():
        c = modele.cours[id_cours]
        duree = duree_en_creneaux(c.duree)
        for salle, var_salle in salles_choisies:
            for ens in ens_tuple:
                for s in range(start_idx, start_idx + duree):
                    presence[(ens.id, id_jour, s, salle.numero)].append(var_salle)

    # 3. Cours fixés (déjà placés dans la grille)
    for fixed in modele.fixed_courses:
        start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
        if start_idx is None:
            continue
        duree = duree_en_creneaux(fixed.cours.duree)
        for ens in fixed.cours.enseignants:
            for salle in fixed.cours.salles_requises or []:
                for s in range(start_idx, start_idx + duree):
                    presence[(ens.id, fixed.id_jour, s, salle.numero)].append(
                        modele.model.NewConstant(1)
                    )

    # Regrouper les salles possibles par (ens_id, id_jour, slot)
    ens_day_slots: defaultdict[tuple[int, int, int], set[str]] = defaultdict(set)
    for (ens_id, id_jour, s, salle_numero), vars_list in presence.items():
        if vars_list:
            ens_day_slots[(ens_id, id_jour, s)].add(salle_numero)

    # Création des pénalités de changement de salle entre slot s et slot s + 1
    for (ens_id, id_jour, s), rooms_s in ens_day_slots.items():
        if ens_id not in concernes or s + 1 >= CRANEAUX_COUNT:
            continue
        rooms_s1 = ens_day_slots.get((ens_id, id_jour, s + 1))
        if not rooms_s1:
            continue

        active_s_vars = [v for r in rooms_s for v in presence[(ens_id, id_jour, s, r)]]
        active_s1_vars = [v for r in rooms_s1 for v in presence[(ens_id, id_jour, s + 1, r)]]

        active_s = modele.model.NewBoolVar(f"ens_act_{ens_id}_{id_jour}_{s}")
        modele.model.AddMaxEquality(active_s, active_s_vars)
        active_s1 = modele.model.NewBoolVar(f"ens_act_{ens_id}_{id_jour}_{s + 1}")
        modele.model.AddMaxEquality(active_s1, active_s1_vars)

        consecutive = modele.model.NewBoolVar(f"ens_consec_{ens_id}_{id_jour}_{s}")
        modele.model.AddBoolAnd([active_s, active_s1]).OnlyEnforceIf(consecutive)
        modele.model.AddBoolOr([active_s.Not(), active_s1.Not()]).OnlyEnforceIf(consecutive.Not())

        common_rooms = rooms_s.intersection(rooms_s1)
        if common_rooms:
            same_room_vars: list[cp_model.IntVar] = []
            for r in common_rooms:
                in_r_s = modele.model.NewBoolVar(f"ens_in_{ens_id}_{id_jour}_{s}_{r}")
                modele.model.AddMaxEquality(in_r_s, presence[(ens_id, id_jour, s, r)])
                in_r_s1 = modele.model.NewBoolVar(f"ens_in_{ens_id}_{id_jour}_{s + 1}_{r}")
                modele.model.AddMaxEquality(in_r_s1, presence[(ens_id, id_jour, s + 1, r)])

                same_r = modele.model.NewBoolVar(f"ens_same_{ens_id}_{id_jour}_{s}_{r}")
                modele.model.AddBoolAnd([in_r_s, in_r_s1]).OnlyEnforceIf(same_r)
                modele.model.AddBoolOr([in_r_s.Not(), in_r_s1.Not()]).OnlyEnforceIf(same_r.Not())
                same_room_vars.append(same_r)

            has_same_room = modele.model.NewBoolVar(f"ens_has_same_{ens_id}_{id_jour}_{s}")
            modele.model.AddMaxEquality(has_same_room, same_room_vars)
        else:
            has_same_room = modele.model.NewConstant(0)

        # Pénalité : 1 si l'enseignant a des cours consécutifs mais change de salle, 0 s'il reste dans la même salle
        changement = modele.model.NewBoolVar(f"ens_chgt_{ens_id}_{id_jour}_{s}")
        modele.model.AddBoolAnd([consecutive, has_same_room.Not()]).OnlyEnforceIf(changement)
        modele.model.AddBoolOr([consecutive.Not(), has_same_room]).OnlyEnforceIf(changement.Not())
        modele.penalites.changement_salle_enseignant.append(changement)


def analyser_changements_salles_enseignants(
    events: list[dict[str, Any]],
    cours: list[Cours],
    salles: list[Salle],
) -> list[str]:
    """
    Parcourt les cours placés et produit un rapport textuel des continuités
    et des changements de salle pour chaque enseignant ayant des cours consécutifs.
    """
    messages: list[str] = []
    cours_by_id = {c.id: c for c in cours}
    salles_by_id = {s.id: s.numero for s in salles}

    # Grouper les événements par enseignant et par jour
    events_by_teacher_day: defaultdict[tuple[int, int], list[dict[str, Any]]] = defaultdict(list)
    for evt in events:
        day_idx = evt.get("dayIndex")
        if day_idx is None:
            continue
        for teacher_id in evt.get("teacherIds", []):
            events_by_teacher_day[(teacher_id, day_idx)].append(evt)

    nb_conserves = 0
    nb_changes = 0
    concernes = enseignants_concernes(e for c in cours for e in c.enseignants)

    for (teacher_id, day_idx), evts in events_by_teacher_day.items():
        if teacher_id not in concernes or len(evts) < 2:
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

                # Enseignant concerné
                ens_obj = None
                if c1:
                    ens_obj = next((e for e in c1.enseignants if e.id == teacher_id), None)
                if not ens_obj and c2:
                    ens_obj = next((e for e in c2.enseignants if e.id == teacher_id), None)
                nom_ens = ens_obj.nom_complet() if ens_obj else f"Enseignant {teacher_id}"

                if set(r1_ids) == set(r2_ids) and r1_ids:
                    nb_conserves += 1
                    msg = (
                        f"[Stabilité salles] {nom_ens} conserve la salle {r1_noms} le {jour_nom} "
                        f"entre {c1_nom} ({e1.get('startTime')}-{e1.get('endTime')}) et {c2_nom} ({e2.get('startTime')}-{e2.get('endTime')})."
                    )
                else:
                    nb_changes += 1
                    msg = (
                        f"[Stabilité salles] Changement de salle pour {nom_ens} le {jour_nom} à {e1.get('endTime')} : "
                        f"{r1_noms} ({c1_nom}) -> {r2_noms} ({c2_nom})."
                    )
                messages.append(msg)
                print(msg)

    if nb_conserves + nb_changes > 0:
        bilan = f"[Stabilité salles] Bilan best-effort : {nb_conserves}/{nb_conserves + nb_changes} transition(s) maintenue(s) dans la même salle."
        messages.append(bilan)
        print(bilan)

    return messages
