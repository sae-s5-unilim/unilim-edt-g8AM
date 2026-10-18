"""Préférences : ce qui est souhaitable sans être obligatoire, traduit en pénalités dans l'objectif."""

from __future__ import annotations

from typing import Any

from models.cours import Cours
from orchestration.grille import (
    CRANEAUX_COUNT,
    ID_JEUDI,
    INDICES_APREM,
    INDICES_DEBUT,
    INDICES_MATIN,
    INDICES_TARDIFS,
)
from orchestration.modele import ModeleEdt, Penalites
from orchestration.options import Options
from salles.optimisation import POIDS_PREFERENCE_NON_AMPHI

# Poids de chaque pénalité dans l'objectif. Négatif : la situation est récompensée.
POIDS_JUMELAGE = 100
POIDS_TARDIFS = 10
POIDS_DEBUT = -5
POIDS_TROUS = 3
POIDS_JEUDI_APREM = 8
POIDS_CM_MATIN = -10
# Plage souhaitée (indisponibilité de nature FLEXIBLE) : évitée si possible. Poids fixe, non réglable.
POIDS_INDISPO_SOUHAITEE = 50


def collecter_penalites(
    penalites: Penalites,
    var: Any,
    cours_item: Cours,
    id_jour: int,
    start_idx: int,
    slot_range: range,
    options: Options,
) -> None:
    """Range un départ possible dans les préférences qu'il touche."""
    if options.pref_courses_morning and start_idx in INDICES_DEBUT:
        penalites.debut.append(var)
    if options.pref_17_19h and any(slot in INDICES_TARDIFS for slot in slot_range):
        penalites.tardifs.append(var)
    if options.pref_thursday_afternoon and id_jour == ID_JEUDI and start_idx in INDICES_APREM:
        penalites.jeudi_aprem.append(var)
    if options.pref_cm_morning and cours_item.type == "CM" and start_idx in INDICES_MATIN:
        penalites.cm_matin.append(var)


def ajouter_penalites_trous(modele: ModeleEdt, options: Options) -> None:
    """« Grouper les cours » : pénalise un départ qui n'a pas de voisin juste après lui."""
    if not options.pref_group_courses:
        return
    for (course_id, day_idx, start_idx), vars_list in modele.course_day_start_map.items():
        if start_idx + 1 < CRANEAUX_COUNT and (course_id, day_idx, start_idx + 1) not in modele.course_day_start_map:
            modele.penalites.trous.extend(vars_list)


def construire_objectif(modele: ModeleEdt, options: Options) -> None:
    print("Ajout des préférences...")
    if options.pref_courses_morning:
        print("- Favoriser les cours le matin")
    if options.pref_17_19h:
        print("- Éviter les cours tardifs (17h30-19h30)")
    if options.pref_group_courses:
        print("- Grouper les cours d'une même journée")
    if options.pref_thursday_afternoon:
        print("- Pas de cours le jeudi après-midi")
    if options.pref_cm_morning:
        print("- Favoriser les CM le matin")

    if modele.penalites.indispo_souhaitee:
        print("- Éviter les plages souhaitées (indisponibilités flexibles)")

    p = modele.penalites
    modele.model.Minimize(
        POIDS_JUMELAGE * sum(p.jumelage)
        + POIDS_PREFERENCE_NON_AMPHI * sum(p.amphi)
        + sum(p.surplus_capacite)
        + POIDS_TARDIFS * sum(p.tardifs)
        + POIDS_DEBUT * sum(p.debut)
        + POIDS_TROUS * sum(p.trous)
        + POIDS_JEUDI_APREM * sum(p.jeudi_aprem)
        + POIDS_CM_MATIN * sum(p.cm_matin)
        + POIDS_INDISPO_SOUHAITEE * sum(p.indispo_souhaitee)
    )
