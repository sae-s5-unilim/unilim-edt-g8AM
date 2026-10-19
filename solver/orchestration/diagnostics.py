"""Pourquoi un cours n'a pas pu être placé : les contraintes sont retirées une à une jusqu'au blocage."""

from __future__ import annotations

from typing import List, Tuple

from models.cours import Cours
from models.jours import Jour
from models.salle import Salle
from orchestration.grille import MOTIF_DUREE_INVALIDE, creneaux, duree_en_creneaux, jours, pause_interdite
from orchestration.indisponibilites import Indisponibilites, plage_touche
from orchestration.options import Options
from salles.jumelage import est_jumele
from salles.optimisation import est_promotion_complete, est_un_amphi


def diagnostiquer_cours(
    c: Cours,
    salles: List[Salle],
    indispos: Indisponibilites,
    options: Options,
) -> Tuple[str, str]:
    """
    Détermine la raison précise pour laquelle un cours ne peut pas être placé.
    Renvoie un tuple (code, reason).
    """
    duree_c = duree_en_creneaux(c.duree)
    if duree_c <= 0:
        return ("INVALID_DURATION", f"{c.id} ({c.nom_groupe}) : {MOTIF_DUREE_INVALIDE}")

    candidats: List[Tuple[int, int, Salle]] = []
    for id_j, j in enumerate(jours):
        for start in range(len(creneaux) - duree_c + 1):
            for s in salles:
                candidats.append((id_j, start, s))

    # --- TEST 1 : SAMEDI ---
    if options.constraint_saturday:
        candidats = [x for x in candidats if jours[x[0]] != Jour.SAMEDI]
        if not candidats:
            return (
                "CONSTRAINT_SATURDAY",
                f"{c.id} ({c.nom_groupe}) : Bloqué par CONTRAINTE SAMEDI (Cours trop long ou pas de place en semaine).",
            )

    # --- TEST 2 : PAUSE DÉJEUNER ---
    filtered_lunch = []
    for (id_j, start, s) in candidats:
        fin = start + duree_c
        if not any(creneaux[k] in pause_interdite for k in range(start, fin)):
            filtered_lunch.append((id_j, start, s))
    candidats = filtered_lunch
    if not candidats:
        return (
            "CONSTRAINT_LUNCH",
            f"{c.id} ({c.nom_groupe}) : Bloqué par PAUSE DÉJEUNER (Durée {c.duree * 60}min impossible à caser sans toucher {pause_interdite}).",
        )

    # --- TEST 2.5 : AMPHI RÉSERVÉ AUX PROMOTIONS COMPLÈTES ---
    if not est_promotion_complete(c):
        candidats_hors_amphi = [x for x in candidats if not est_un_amphi(x[2])]
        if not candidats_hors_amphi and candidats:
            return (
                "CONSTRAINT_AMPHI_RESERVED",
                f"{c.id} ({c.nom_groupe}) : Bloqué par CONTRAINTE AMPHI (Seuls des amphis sont disponibles, mais réservés aux promotions complètes).",
            )
        candidats = candidats_hors_amphi

    # --- TEST 3 : TAILLE SALLE ---
    if options.constraint_room_too_small and not est_jumele(c):
        candidats = [x for x in candidats if x[2].capacite >= c.effectif]
        if not candidats:
            return (
                "ROOM_CAPACITY",
                f"{c.id} ({c.nom_groupe}) : Bloqué par TAILLE SALLES (Aucune salle > {c.effectif} places).",
            )

    # --- TEST 4 : SALLE REQUISE ---
    if options.constraint_required_room and c.salles_requises_str:
        candidats = [x for x in candidats if x[2].numero in c.salles_requises_str]
        if not candidats:
            return (
                "CONSTRAINT_REQUIRED_ROOM",
                f"{c.id} ({c.nom_groupe}) : Bloqué par SALLE REQUISE (Salles demandées {c.salles_requises_str} incompatibles avec taille/dispo).",
            )

    # --- TEST 5 : SALLE PC ---
    if options.constraint_room_too_small_pc and c.ordinateurs_requis and not est_jumele(c):
        candidats = [x for x in candidats if x[2].ordinateurs >= c.effectif / 2]
        if not candidats:
            return (
                "CONSTRAINT_PC_ROOM",
                f"{c.id} ({c.nom_groupe}) : Bloqué par SALLE INFORMATIQUE (Pas assez de PC).",
            )

    # --- TEST 6 : INDISPO SALLES ---
    if options.constraint_indispo_rooms:
        filtered_rooms = []
        for (id_j, start, s) in candidats:
            is_blocked = False
            for ind in indispos.salles:
                if ind.salle_numero == s.numero and ind.jour == jours[id_j]:
                    if plage_touche(start, start + duree_c, ind.creneau_debut, ind.creneau_fin):
                        is_blocked = True
                        break
            if not is_blocked:
                filtered_rooms.append((id_j, start, s))
        candidats = filtered_rooms
        if not candidats:
            return (
                "INDISPO_ROOM",
                f"{c.id} ({c.nom_groupe}) : Bloqué par INDISPO SALLES (Agenda salles complet sur les créneaux valides).",
            )

    # --- TEST 7 : INDISPO ENSEIGNANTS ---
    if options.constraint_indispo_teachers and not getattr(c, "is_autonomous", False):
        configs = []
        if c.enseignants:
            configs = [c.enseignants]
        elif getattr(c, "enseignants_possibles", None):
            configs = [[e] for e in c.enseignants_possibles]
        else:
            return (
                "NO_TEACHER_AVAILABLE",
                f"{c.id} ({c.nom_groupe}) : Bloqué par ABSENCE ENSEIGNANT (Aucun enseignant autorisé pour ce cours).",
            )

        filtered_teachers = []
        for (id_j, start, s) in candidats:
            config_disponible = False
            for ens_config in configs:
                codes = [e.code for e in ens_config]
                bloque = False
                for ind in indispos.enseignants:
                    if ind.enseignant_code in codes and ind.jour == jours[id_j]:
                        if plage_touche(start, start + duree_c, ind.creneau_debut, ind.creneau_fin):
                            bloque = True
                            break
                if not bloque:
                    config_disponible = True
                    break
            if config_disponible:
                filtered_teachers.append((id_j, start, s))

        candidats = filtered_teachers
        if not candidats:
            all_codes = {e.code for ens_config in configs for e in ens_config}
            details = [
                f"{ind.enseignant_code} ({ind.jour.value} {ind.creneau_debut}-{ind.creneau_fin})"
                for ind in indispos.enseignants
                if ind.enseignant_code in all_codes
            ]
            details_str = ", ".join(details) if details else "Aucun créneau d'indisponibilité renseigné"
            return (
                "NOT_SCHEDULED",
                f"{c.id} ({c.nom_groupe}) : Bloqué par INDISPO ENSEIGNANT (Agenda prof complet ou incompatible). Enseignants indisponibles: {details_str}",
            )

    if len(candidats) > 0:
        return (
            "GLOBAL_CONFLICT",
            f"{c.id} ({c.nom_groupe}) : Conflit global (Le cours rentre théoriquement, mais est bloqué par les autres cours/groupes).",
        )
    return ("UNKNOWN_ERROR", f"{c.id} : Bloqué par une combinaison inconnue.")
