"""
Pourquoi un cours n'a pas pu être placé : les contraintes statiques sont d'abord testées une à une,
puis les créneaux candidats restants sont croisés avec l'emploi du temps réellement généré afin de
désigner la cause exacte (groupe déjà en cours, enseignant occupé / plafond quotidien ou consécutif,
salles compatibles toutes prises, jour férié, ou arrêt à la limite de temps).
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from models.cours import Cours
from models.enseignant import Enseignant
from models.jours import Jour
from models.salle import Salle
from orchestration.grille import (
    FIN_SAMEDI,
    HORAIRE_TO_INDEX,
    MOTIF_DUREE_INVALIDE,
    PAUSE_INDICES,
    creneaux,
    duree_en_creneaux,
    garde_une_pause,
    heure_fin,
    jours,
)
from orchestration.indisponibilites import Indisponibilites, plage_touche
from orchestration.options import Options
from planning.autonomie import peut_etre_en_autonomie
from salles.jumelage import est_jumele, nb_salles_demandees
from salles.optimisation import est_promotion_complete, est_un_amphi

if TYPE_CHECKING:
    from ortools.sat.python import cp_model

    from orchestration.modele import ModeleEdt


@dataclass(frozen=True)
class CoursPlace:
    """Cours effectivement posé dans l'emploi du temps généré (ou déjà fixé)."""

    id_cours: int
    code: str
    nom_groupe: str
    publics: frozenset[str]
    id_jour: int
    debut: int
    fin: int
    duree_minutes: int
    salle_numeros: frozenset[str]
    enseignant_ids: frozenset[int]


def publics_du_cours(c: Cours) -> frozenset[str]:
    """Groupes et sous-groupes (récursivement) touchés par un cours, comme dans `ModeleEdt`."""
    noms: set[str] = set()
    for g in c.groupes:
        noms.add(g.nom)
        for sg in g.get_all_sous_groupes():
            noms.add(sg.nom)
    return frozenset(noms)


def construire_cours_places(modele: ModeleEdt, solver: cp_model.CpSolver) -> list[CoursPlace]:
    """Extrait la liste des cours réellement placés (résolus + fixés) à partir de la solution."""
    places: list[CoursPlace] = []

    for (id_cours, id_jour, start, salle_numero, ens_tuple), var in modele.start_vars.items():
        if solver.Value(var) != 1:
            continue
        c = modele.cours[id_cours]
        duree_slots = duree_en_creneaux(c.duree)
        places.append(
            CoursPlace(
                id_cours=id_cours,
                code=c.code,
                nom_groupe=c.nom_groupe,
                publics=frozenset(modele.publics[id_cours]),
                id_jour=id_jour,
                debut=start,
                fin=start + duree_slots,
                duree_minutes=round(c.duree * 60),
                salle_numeros=frozenset([salle_numero]),
                enseignant_ids=frozenset(e.id for e in ens_tuple),
            )
        )

    for (id_cours, id_jour, start, ens_tuple), (
        depart,
        salles_choisies,
    ) in modele.jumelage_vars.items():
        if solver.Value(depart) != 1:
            continue
        c = modele.cours[id_cours]
        duree_slots = duree_en_creneaux(c.duree)
        numeros = frozenset(
            s.numero for s, var_salle in salles_choisies if solver.Value(var_salle) == 1
        )
        places.append(
            CoursPlace(
                id_cours=id_cours,
                code=c.code,
                nom_groupe=c.nom_groupe,
                publics=frozenset(modele.publics[id_cours]),
                id_jour=id_jour,
                debut=start,
                fin=start + duree_slots,
                duree_minutes=round(c.duree * 60),
                salle_numeros=numeros,
                enseignant_ids=frozenset(e.id for e in ens_tuple),
            )
        )

    for fixed in modele.fixed_courses:
        start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
        if start_idx is None:
            continue
        c = fixed.cours
        duree_slots = duree_en_creneaux(c.duree)
        places.append(
            CoursPlace(
                id_cours=fixed.id_cours,
                code=c.code,
                nom_groupe=c.nom_groupe,
                publics=frozenset(modele.publics[fixed.id_cours]),
                id_jour=fixed.id_jour,
                debut=start_idx,
                fin=start_idx + duree_slots,
                duree_minutes=round(c.duree * 60),
                salle_numeros=frozenset(s.numero for s in (c.salles_requises or [])),
                enseignant_ids=frozenset(e.id for e in (c.enseignants or [])),
            )
        )

    return places


def charges_enseignants(cours: list[Cours]) -> dict[int, float]:
    """
    Heures demandées par enseignant dans cette génération, en heures. Seuls comptent les cours dont
    l'enseignant est déjà connu : c'est ce que compte aussi la limite horaire hebdomadaire.
    """
    charges: dict[int, float] = {}
    for c in cours:
        for e in c.enseignants:
            charges[e.id] = charges.get(e.id, 0.0) + c.duree
    return charges


def _plafond_depasse(c: Cours, charges: dict[int, float] | None, options: Options) -> str | None:
    """
    Motif du blocage quand un enseignant du cours a plus d'heures à donner que son plafond hebdomadaire :
    tous ses cours ne peuvent alors pas être placés, et le solveur en laisse certains de côté.
    """
    if not charges or not options.constraint_teacher_hours_limit:
        return None
    for e in c.enseignants:
        plafond = e.plafond_semaine / 60
        demandees = charges.get(e.id, 0.0)
        if demandees > plafond:
            return (
                f"{c.id} ({c.nom_groupe}) : Bloqué par le PLAFOND HORAIRE de {e.code} "
                f"({demandees:g} h de cours demandées cette semaine pour un plafond de {plafond:g} h, "
                f"{e.libelle_categorie}) : tous ses cours ne peuvent pas être placés."
            )
    return None


def _plage_pause(pause_indices: set[int]) -> str:
    """« 12:00-13:30 » à partir des créneaux de la pause."""
    if not pause_indices:
        return "(aucune)"
    return f"{creneaux[min(pause_indices)]}-{heure_fin(max(pause_indices), 1)}"


def _configs_enseignants(c: Cours) -> list[list[Enseignant]]:
    if c.enseignants:
        return [c.enseignants]
    if getattr(c, "enseignants_possibles", None):
        return [[e] for e in c.enseignants_possibles]
    return []


def _config_sans_indispo_statique(
    ens_config: list[Enseignant],
    id_j: int,
    start: int,
    duree_c: int,
    indispos: Indisponibilites,
    options: Options,
) -> bool:
    if not options.constraint_indispo_teachers:
        return True
    codes = {e.code for e in ens_config}
    for ind in indispos.enseignants:
        if (
            ind.enseignant_code in codes
            and ind.jour == jours[id_j]
            and plage_touche(start, start + duree_c, ind.creneau_debut, ind.creneau_fin)
        ):
            return False
    return True


def _chaine_avec(intervalles: list[tuple[int, int]], debut: int, fin: int) -> int:
    """
    Nombre de cours d'affilée (la fin de l'un est le début du suivant) dans la suite qui contient le
    cours [debut, fin[, parmi les cours disjoints `intervalles` de l'enseignant ce jour-là. Comme
    dans `contraintes.limite_cours_consecutifs_enseignants`, une suite qui ne passe pas par ce cours
    (des cours déjà fixés, par exemple) ne l'empêche pas d'être placé.
    """
    # Un cours de durée nulle ferait tourner les boucles sur place
    par_debut = {d: f for d, f in intervalles if f > d}
    par_fin = {f: d for d, f in par_debut.items()}
    longueur = 1
    curseur = debut
    while curseur in par_fin:
        longueur += 1
        curseur = par_fin[curseur]
    curseur = fin
    while curseur in par_debut:
        longueur += 1
        curseur = par_debut[curseur]
    return longueur


def _diagnostiquer_sur_edt(
    c: Cours,
    duree_c: int,
    candidats: list[tuple[int, int, Salle]],
    indispos: Indisponibilites,
    options: Options,
    pause_indices: set[int],
    pause_creneaux: int,
    cours_places_edt: list[CoursPlace],
    est_optimal: bool,
) -> tuple[str, str]:
    """Croise les créneaux candidats restants avec l'emploi du temps réellement généré."""
    publics_c = publics_du_cours(c)

    # Pré-indexation par jour pour accélérer les vérifications
    par_jour: defaultdict[int, list[CoursPlace]] = defaultdict(list)
    occ_public_jour: defaultdict[tuple[str, int], set[int]] = defaultdict(set)
    occ_ens_jour: defaultdict[tuple[int, int], set[int]] = defaultdict(set)
    minutes_ens_jour: defaultdict[tuple[int, int], int] = defaultdict(int)
    intervalles_ens_jour: defaultdict[tuple[int, int], list[tuple[int, int]]] = defaultdict(list)

    for cp in cours_places_edt:
        par_jour[cp.id_jour].append(cp)
        slots_cp = range(cp.debut, cp.fin)
        for pub in cp.publics:
            occ_public_jour[(pub, cp.id_jour)].update(slots_cp)
        for eid in cp.enseignant_ids:
            occ_ens_jour[(eid, cp.id_jour)].update(slots_cp)
            minutes_ens_jour[(eid, cp.id_jour)] += cp.duree_minutes
            intervalles_ens_jour[(eid, cp.id_jour)].append((cp.debut, cp.fin))

    # --- 9a : OCCUPATION DU GROUPE / PUBLIC (ET PAUSE DÉJEUNER DU GROUPE) ---
    candidats_groupe: list[tuple[int, int, Salle]] = []
    for id_j, start, s in candidats:
        fin = start + duree_c
        plage = set(range(start, fin))
        chevauche_groupe = any(
            bool(cp.publics & publics_c) and cp.debut < fin and cp.fin > start
            for cp in par_jour[id_j]
        )
        if chevauche_groupe:
            continue
        if jours[id_j] != Jour.SAMEDI and any(
            not garde_une_pause(occ_public_jour[(pub, id_j)] | plage, pause_indices, pause_creneaux)
            for pub in publics_c
        ):
            continue
        candidats_groupe.append((id_j, start, s))

    if not candidats_groupe:
        return (
            "GROUP_CONFLICT",
            f"{c.id} ({c.nom_groupe}) : Bloqué par L'EMPLOI DU TEMPS DU GROUPE "
            f"({c.nom_groupe} a déjà cours ou sa pause déjeuner sur tous les créneaux possibles).",
        )

    # --- 9b, 9c, 9d : OCCUPATION ET LIMITES QUOTIDIENNE / CONSÉCUTIVE DE L'ENSEIGNANT ---
    autonomie_autorisee = c.is_autonomous or peut_etre_en_autonomie(c)
    configs = _configs_enseignants(c)
    # `enseignants_possibles` vaut None pour un cours en autonomie ou qui l'autorise
    noms_ens = ", ".join(e.code for e in c.enseignants or c.enseignants_possibles or []) or (
        "enseignant"
    )

    if not autonomie_autorisee and configs:
        # 9b : chevauchement direct ou pause déjeuner de l'enseignant
        candidats_ens_libre: list[tuple[int, int, Salle, list[list[Enseignant]]]] = []
        for id_j, start, s in candidats_groupe:
            fin = start + duree_c
            plage = set(range(start, fin))
            configs_libres: list[list[Enseignant]] = []
            for cfg in configs:
                if not _config_sans_indispo_statique(cfg, id_j, start, duree_c, indispos, options):
                    continue
                libre = True
                for e in cfg:
                    if occ_ens_jour[(e.id, id_j)] & plage:
                        libre = False
                        break
                    if jours[id_j] != Jour.SAMEDI and not garde_une_pause(
                        occ_ens_jour[(e.id, id_j)] | plage, pause_indices, pause_creneaux
                    ):
                        libre = False
                        break
                if libre:
                    configs_libres.append(cfg)
            if configs_libres:
                candidats_ens_libre.append((id_j, start, s, configs_libres))

        if not candidats_ens_libre:
            return (
                "TEACHER_CONFLICT",
                f"{c.id} ({c.nom_groupe}) : Bloqué par OCCUPATION ENSEIGNANT "
                f"({noms_ens} déjà en cours ou en pause déjeuner sur tous les créneaux libres du groupe).",
            )

        # 9c : plafond quotidien d'heures de l'enseignant
        duree_min = round(c.duree * 60)
        if options.constraint_teacher_daily_hours_limit:
            candidats_ens_jour: list[tuple[int, int, Salle, list[list[Enseignant]]]] = []
            for id_j, start, s, cfgs in candidats_ens_libre:
                cfgs_ok = [
                    cfg
                    for cfg in cfgs
                    if all(
                        minutes_ens_jour[(e.id, id_j)] + duree_min <= e.plafond_jour for e in cfg
                    )
                ]
                if cfgs_ok:
                    candidats_ens_jour.append((id_j, start, s, cfgs_ok))
            if not candidats_ens_jour:
                return (
                    "TEACHER_DAILY_LIMIT",
                    f"{c.id} ({c.nom_groupe}) : Bloqué par PLAFOND QUOTIDIEN ENSEIGNANT "
                    f"({noms_ens} dépasserait sa limite d'heures par jour sur les créneaux restants).",
                )
            candidats_ens_libre = candidats_ens_jour

        # 9d : nombre maximal de cours consécutifs de l'enseignant
        if options.constraint_teacher_consecutive_limit:
            candidats_ens_consec: list[tuple[int, int, Salle]] = []
            for id_j, start, s, cfgs in candidats_ens_libre:
                fin = start + duree_c
                cfgs_ok = [
                    cfg
                    for cfg in cfgs
                    if all(
                        _chaine_avec(intervalles_ens_jour[(e.id, id_j)], start, fin)
                        <= e.max_consecutifs
                        for e in cfg
                    )
                ]
                if cfgs_ok:
                    candidats_ens_consec.append((id_j, start, s))
            if not candidats_ens_consec:
                return (
                    "TEACHER_CONSECUTIVE_LIMIT",
                    f"{c.id} ({c.nom_groupe}) : Bloqué par LIMITE DE COURS CONSÉCUTIFS "
                    f"({noms_ens} dépasserait le nombre maximal de cours d'affilée autorisé).",
                )
            candidats_apres_ens = candidats_ens_consec
        else:
            candidats_apres_ens = [(id_j, start, s) for id_j, start, s, _ in candidats_ens_libre]
    else:
        candidats_apres_ens = candidats_groupe

    # --- 9e : OCCUPATION DES SALLES COMPATIBLES ---
    salles_libres_par_creneau: defaultdict[tuple[int, int], set[str]] = defaultdict(set)
    for id_j, start, s in candidats_apres_ens:
        fin = start + duree_c
        salle_prise = any(
            s.numero in cp.salle_numeros and cp.debut < fin and cp.fin > start
            for cp in par_jour[id_j]
        )
        if not salle_prise:
            salles_libres_par_creneau[(id_j, start)].add(s.numero)

    nb_salles_requises = nb_salles_demandees(c)
    creneaux_salles_ok = [
        cle
        for cle, libres in salles_libres_par_creneau.items()
        if len(libres) >= nb_salles_requises
    ]
    if not creneaux_salles_ok:
        return (
            "ROOM_CONFLICT",
            f"{c.id} ({c.nom_groupe}) : Bloqué par OCCUPATION DES SALLES "
            f"(Toutes les salles compatibles sont déjà occupées par d'autres cours sur les créneaux libres).",
        )

    # --- 9f : ARRÊT À LA LIMITE DE TEMPS OU CONFLIT COMBINATOIRE RÉSIDUEL ---
    if not est_optimal:
        return (
            "SOLVER_TIME_LIMIT",
            f"{c.id} ({c.nom_groupe}) : Non placé dans le temps imparti "
            f"(au moins un créneau reste libre, relancer ou placer manuellement).",
        )

    return (
        "GLOBAL_CONFLICT",
        f"{c.id} ({c.nom_groupe}) : Conflit entre cours de la semaine "
        f"(combinaison d'horaires, de groupes, d'enseignants ou de salles incompatible).",
    )


def diagnostiquer_cours(
    c: Cours,
    salles: list[Salle],
    indispos: Indisponibilites,
    options: Options,
    charges: dict[int, float] | None = None,
    pause_indices: set[int] = PAUSE_INDICES,
    pause_creneaux: int = 2,
    cours_places_edt: list[CoursPlace] | None = None,
    est_optimal: bool = True,
) -> tuple[str, str]:
    """
    Détermine la raison précise pour laquelle un cours ne peut pas être placé.
    Renvoie un tuple (code, reason).
    - Teste d'abord les contraintes propres au cours (jours fériés, samedi, pause, salles, indispos,
      plafond hebdomadaire de l'enseignant).
    - Si `cours_places_edt` est fourni, croise les créneaux restants avec l'EDT réellement généré
      pour identifier le blocage exact (groupe, enseignant, limites quotidiennes/consécutives,
      salles occupées ou limite de temps du solveur).
    """
    duree_c = duree_en_creneaux(c.duree)
    if duree_c <= 0:
        return ("INVALID_DURATION", f"{c.id} ({c.nom_groupe}) : {MOTIF_DUREE_INVALIDE}")

    candidats: list[tuple[int, int, Salle]] = []
    for id_j in range(len(jours)):
        # Le samedi ferme à 13:00, comme dans `variables._departs_possibles`
        fin_journee = FIN_SAMEDI if jours[id_j] == Jour.SAMEDI else len(creneaux)
        for start in range(fin_journee - duree_c + 1):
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

    # --- TEST 1.5 : JOURS FÉRIÉS ET VACANCES ---
    if options.jours_feries:
        candidats = [x for x in candidats if x[0] not in options.jours_feries]
        if not candidats:
            return (
                "HOLIDAY",
                f"{c.id} ({c.nom_groupe}) : Bloqué par JOURS FÉRIÉS OU VACANCES (Aucun créneau ouvré disponible cette semaine).",
            )

    # --- TEST 2 : PAUSE DÉJEUNER ---
    filtered_lunch = []
    for id_j, start, s in candidats:
        fin = start + duree_c
        # Pause déjeuner de l'année, du lundi au vendredi seulement (#232) : le cours seul doit en
        # laisser une dans la fenêtre
        if jours[id_j] == Jour.SAMEDI or garde_une_pause(
            set(range(start, fin)), pause_indices, pause_creneaux
        ):
            filtered_lunch.append((id_j, start, s))
    candidats = filtered_lunch
    if not candidats:
        return (
            "CONSTRAINT_LUNCH",
            f"{c.id} ({c.nom_groupe}) : Bloqué par PAUSE DÉJEUNER (Durée {c.duree * 60}min impossible à caser sans supprimer la pause de {pause_creneaux * 30} min entre {_plage_pause(pause_indices)}).",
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
        for id_j, start, s in candidats:
            is_blocked = False
            for ind in indispos.salles:
                if (
                    ind.salle_numero == s.numero
                    and ind.jour == jours[id_j]
                    and plage_touche(start, start + duree_c, ind.creneau_debut, ind.creneau_fin)
                ):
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
        configs = _configs_enseignants(c)
        if not configs:
            return (
                "NO_TEACHER_AVAILABLE",
                f"{c.id} ({c.nom_groupe}) : Bloqué par ABSENCE ENSEIGNANT (Aucun enseignant autorisé pour ce cours).",
            )

        filtered_teachers = []
        for id_j, start, s in candidats:
            if any(
                _config_sans_indispo_statique(cfg, id_j, start, duree_c, indispos, options)
                for cfg in configs
            ):
                filtered_teachers.append((id_j, start, s))

        candidats = filtered_teachers
        if not candidats:
            all_codes = {e.code for ens_config in configs for e in ens_config}
            details = [
                f"{ind.enseignant_code} ({ind.jour.value} {ind.creneau_debut}-{ind.creneau_fin})"
                for ind in indispos.enseignants
                if ind.enseignant_code in all_codes
            ]
            details_str = (
                ", ".join(details) if details else "Aucun créneau d'indisponibilité renseigné"
            )
            return (
                "NOT_SCHEDULED",
                f"{c.id} ({c.nom_groupe}) : Bloqué par INDISPO ENSEIGNANT (Agenda prof complet ou incompatible). Enseignants indisponibles: {details_str}",
            )

    # --- TEST 8 : PLAFOND HORAIRE DE L'ENSEIGNANT ---
    motif_plafond = _plafond_depasse(c, charges, options)
    if candidats and motif_plafond:
        return ("TEACHER_HOURS_LIMIT", motif_plafond)

    # --- TEST 9 : CROISEMENT AVEC L'EDT RÉELLEMENT GÉNÉRÉ ---
    if len(candidats) > 0:
        if cours_places_edt is not None:
            return _diagnostiquer_sur_edt(
                c=c,
                duree_c=duree_c,
                candidats=candidats,
                indispos=indispos,
                options=options,
                pause_indices=pause_indices,
                pause_creneaux=pause_creneaux,
                cours_places_edt=cours_places_edt,
                est_optimal=est_optimal,
            )
        return (
            "GLOBAL_CONFLICT",
            f"{c.id} ({c.nom_groupe}) : Conflit entre cours de la semaine (combinaison d'horaires, de groupes, d'enseignants ou de salles incompatible).",
        )
    return ("UNKNOWN_ERROR", f"{c.id} : Bloqué par une combinaison inconnue.")
