import datetime
import json
import math
import os
from collections import defaultdict
from typing import Any, Callable, DefaultDict, Dict, List, Optional, Set, Tuple
from ortools.sat.python import cp_model
from models.cours import Cours
from models.groupe import TypeGroupe
from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle
from models.jours import Jour
from models.salle import Salle
from salles.jumelage import (
    CODE_JUMELAGE,
    contraindre_jumelage,
    creneau_jumelable,
    est_jumele,
    motif_aucun_creneau_commun,
    motif_jumelage_impossible,
    nb_salles_demandees,
    salles_eligibles,
)
from salles.optimisation import (
    POIDS_PREFERENCE_NON_AMPHI,
    est_promotion_complete,
    est_un_amphi,
    salle_autorisee_pour_cours,
    surplus_capacite_salle,
)

# Trace de mise au point : un fichier n'est écrit que si SOLVER_DEBUG_FILE le demande.
# L'ancien solveur écrivait « edt.json » à chaque résolution, dans son dossier courant.
FILE_NAME = os.environ.get("SOLVER_DEBUG_FILE", "")

# Gérer jours fériés contrainte et préferences
# calcul des contraintes de base rapide: dispo inférieur a créneaux

# Contraintes et préférences réglables depuis l'écran de génération.
#
# Les identifiants sont ceux de `packages/shared/src/generation.ts` (stockés tels quels dans les demandes
# de génération) et les valeurs ci-dessous en sont les valeurs par défaut : un test vérifie qu'elles ne
# divergent pas. Une clé absente d'une demande prend sa valeur par défaut.
# Attention au sens de USE_CONSTRAINT_SATURDAY : activée, elle INTERDIT le samedi (« Pas de samedi »).
DEFAULT_CONSTRAINTS: Dict[str, bool] = {
    "USE_CONSTRAINT_SATURDAY": True,
    "USE_CONSTRAINT_INDISPO_TEACHERS": True,
    "USE_CONSTRAINT_INDISPO_ROOMS": True,
    "USE_CONSTRAINT_ROOM_TOO_SMALL": True,
    "USE_CONSTRAINT_ROOM_TOO_SMALL_PC": True,
    "USE_CONSTRAINT_REQUIRED_ROOM": True,
    "USE_CONSTRAINT_TEACHER_HOURS_LIMIT": True,
    "USE_PREF_CM_MORNING": False,
    "USE_PREF_17_19H": True,
    "USE_PREF_GROUP_COURSES": False,
    "USE_PREF_THURSDAY_AFTERNOON": True,
    "USE_PREF_COURSES_MORNING": False,
}


def resolve_constraints(constraints: Optional[Dict[str, bool]]) -> Dict[str, bool]:
    """Valeurs par défaut, complétées par celles de la demande ; une clé inconnue est ignorée."""
    resolved = dict(DEFAULT_CONSTRAINTS)
    for key, value in (constraints or {}).items():
        if key in resolved:
            resolved[key] = bool(value)
        else:
            print(f"Contrainte inconnue ignorée : {key}")
    return resolved


# ------------------------
# Données générales
# ------------------------
jours = [Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]

# Créneaux horaires de 30 min de 8h à 19h30
creneaux = [
    "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
    "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
    "16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00"
]

CRANEAUX_COUNT = len(creneaux)
HORAIRE_TO_INDEX = {horaire: idx for idx, horaire in enumerate(creneaux)}
# Ajouter aussi le format HH:MM:SS pour compatibilité avec l'API
HORAIRE_TO_INDEX.update({f"{horaire}:00": idx for idx, horaire in enumerate(creneaux)})


def normalize_time(time_str: str) -> str:
    """Normalise une heure au format HH:MM (enlève les secondes si présentes)."""
    if time_str and len(time_str) > 5:
        return time_str[:5]
    return time_str


def _minutes_depuis_ouverture(heure: str) -> int | None:
    """« HH:MM » ou « HH:MM:SS » -> minutes écoulées depuis 08:00, ou None si illisible."""
    try:
        heures, minutes = normalize_time(heure).split(":")
        return int(heures) * 60 + int(minutes) - 8 * 60
    except (AttributeError, ValueError):
        return None


def _index_debut(heure: str) -> int | None:
    """Premier créneau touché par une heure de début : une heure hors grille est arrondie vers le bas."""
    minutes = _minutes_depuis_ouverture(heure)
    if minutes is None or minutes < 0 or minutes >= CRANEAUX_COUNT * 30:
        return None
    return minutes // 30


def _index_fin(heure: str) -> int | None:
    """
    Borne de fin **exclue** : « 19:30 » vaut CRANEAUX_COUNT, et une heure hors grille est arrondie
    vers le haut, du côté prudent (ne jamais libérer un créneau que la plage touche).
    """
    minutes = _minutes_depuis_ouverture(heure)
    if minutes is None or minutes <= 0:
        return None
    return min(-(-minutes // 30), CRANEAUX_COUNT)


def _build_unavailability_map(
    indispos: List[Any],
    key_getter: Callable[[Any], str],
    label: str,
    jour_to_index: Dict[Jour, int],
) -> Dict[Tuple[str, int], List[bool]]:
    """
    Return a map (entity_code, day_index) -> boolean slots marking unavailable times.

    Une plage « de 14:00 à 16:00 » bloque [14:00, 16:00[ : un cours peut commencer à 16:00.
    """
    unavailability: Dict[Tuple[str, int], List[bool]] = {}
    for indispo in indispos:
        jour_idx = jour_to_index.get(indispo.jour)
        if jour_idx is None:
            continue
        debut_idx = _index_debut(indispo.creneau_debut)
        fin_idx = _index_fin(indispo.creneau_fin)
        if debut_idx is None or fin_idx is None:
            print(
                f"Erreur: plage {indispo.creneau_debut}-{indispo.creneau_fin} hors de la grille 08:00-19:30 pour {label}"
            )
            continue
        if fin_idx < debut_idx:
            debut_idx, fin_idx = fin_idx, debut_idx
        key = (key_getter(indispo), jour_idx)
        slots = unavailability.setdefault(key, [False] * CRANEAUX_COUNT)
        for idx in range(debut_idx, fin_idx):
            slots[idx] = True
    return unavailability


def _plage_touche(start: int, end: int, debut: str, fin: str) -> bool:
    """Le cours [start, end[ (en créneaux) chevauche-t-il la plage [debut, fin[ ?"""
    d_idx, f_idx = _index_debut(debut), _index_fin(fin)
    if d_idx is None or f_idx is None:
        return False
    return start < f_idx and d_idx < end


def _has_overlap(slots: List[bool], start: int, end: int) -> bool:
    return any(slots[idx] for idx in range(start, end))

# Pause déjeuner interdite
pause_interdite = ["12:00", "12:30", "13:00"]

def duree_en_creneaux(duree_heures: float) -> int:
    """
    Nombre de créneaux de 30 min qu'occupe un cours, arrondi au créneau supérieur.

    Une durée tronquée laisserait croire que l'enseignant, la salle ou le groupe est libre pendant
    la fin du cours. Toute durée positive occupe au moins un créneau (durée minimale : 30 min) ;
    une durée nulle ou négative n'en occupe aucun et le cours est refusé (INVALID_DURATION).
    """
    if duree_heures <= 0:
        return 0
    # Les durées arrivent en heures décimales (minutes / 60) : on retire le bruit flottant avant d'arrondir.
    return max(1, math.ceil(round(duree_heures * 2, 6)))


MOTIF_DUREE_INVALIDE = "Durée nulle ou négative : le cours ne peut pas être placé (durée minimale : 30 min)."


def _heure_fin(start_idx: int, duree_creneaux: int) -> str:
    """Heure de fin « HH:MM » d'un cours qui commence au créneau start_idx."""
    fin = datetime.datetime.strptime(creneaux[start_idx + duree_creneaux - 1], "%H:%M")
    return (fin + datetime.timedelta(minutes=30)).strftime("%H:%M")


def _evenement(c: Cours, id_jour: int, debut: str, fin: str, salle_ids: List[int]) -> Dict[str, Any]:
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

    return {
        "slotId": c.id,  # Gardé pour compatibilité/debug
        "teacherIds": [ens.id for ens in c.enseignants],
        "roomIds": salle_ids,
        "startTime": debut,
        "endTime": fin,
        "dayIndex": id_jour,
        # Nouvelles informations complètes
        "promotionId": promotion_id,
        "groupId": group_id,
        "subgroupId": subgroup_id,
        "teachingId": c.matiere.id if hasattr(c.matiere, 'id') else None,
        "duration": c.duree,
        "type": c.type,
        "isNeutralized": getattr(c, 'is_neutralized', False),
        "isEvaluation": getattr(c, 'is_evaluation', False),
        "isReplaced": getattr(c, 'is_replaced', False),
    }


def diagnostiquer_cours(
    c: Cours,
    salles: List[Salle],
    indisponibilites_salles: List[IndisponibiliteSalle],
    indisponibilites_enseignants: List[IndisponibiliteEnseignant],
    options: Dict[str, bool],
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
    if options.get("USE_CONSTRAINT_SATURDAY", True):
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
    if options.get("USE_CONSTRAINT_ROOM_TOO_SMALL", True) and not est_jumele(c):
        candidats = [x for x in candidats if x[2].capacite >= c.effectif]
        if not candidats:
            return (
                "ROOM_CAPACITY",
                f"{c.id} ({c.nom_groupe}) : Bloqué par TAILLE SALLES (Aucune salle > {c.effectif} places).",
            )

    # --- TEST 4 : SALLE REQUISE ---
    if options.get("USE_CONSTRAINT_REQUIRED_ROOM", True) and c.salles_requises_str:
        candidats = [x for x in candidats if x[2].numero in c.salles_requises_str]
        if not candidats:
            return (
                "CONSTRAINT_REQUIRED_ROOM",
                f"{c.id} ({c.nom_groupe}) : Bloqué par SALLE REQUISE (Salles demandées {c.salles_requises_str} incompatibles avec taille/dispo).",
            )

    # --- TEST 5 : SALLE PC ---
    if options.get("USE_CONSTRAINT_ROOM_TOO_SMALL_PC", True) and c.ordinateurs_requis and not est_jumele(c):
        candidats = [x for x in candidats if x[2].ordinateurs >= c.effectif / 2]
        if not candidats:
            return (
                "CONSTRAINT_PC_ROOM",
                f"{c.id} ({c.nom_groupe}) : Bloqué par SALLE INFORMATIQUE (Pas assez de PC).",
            )

    # --- TEST 6 : INDISPO SALLES ---
    if options.get("USE_CONSTRAINT_INDISPO_ROOMS", True):
        filtered_rooms = []
        for (id_j, start, s) in candidats:
            is_blocked = False
            for ind in indisponibilites_salles:
                if ind.salle_numero == s.numero and ind.jour == jours[id_j]:
                    if _plage_touche(start, start + duree_c, ind.creneau_debut, ind.creneau_fin):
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
    if options.get("USE_CONSTRAINT_INDISPO_TEACHERS", True):
        filtered_teachers = []
        for (id_j, start, s) in candidats:
            is_blocked = False
            for ind in indisponibilites_enseignants:
                if ind.enseignant_code in (c.code_enseignants or []) and ind.jour == jours[id_j]:
                    if _plage_touche(start, start + duree_c, ind.creneau_debut, ind.creneau_fin):
                        is_blocked = True
                        break
            if not is_blocked:
                filtered_teachers.append((id_j, start, s))
        candidats = filtered_teachers
        if not candidats:
            details = [
                f"{ind.enseignant_code} ({ind.jour.value} {ind.creneau_debut}-{ind.creneau_fin})"
                for ind in indisponibilites_enseignants
                if ind.enseignant_code in (c.code_enseignants or [])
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


# ------------------------
# Liste des sous-groupes + effectifs par cours
# Utilise la méthode récursive pour obtenir tous les sous-groupes (incluant les sous-groupes des sous-groupes)
# ------------------------
def do_generation(cours: List[Cours], salles: List[Salle], indisponibilites_enseignants: List[IndisponibiliteEnseignant], indisponibilites_salles: List[IndisponibiliteSalle], constraints: Optional[Dict[str, bool]] = None) -> Dict[str, Any]:
    tic = datetime.datetime.now()
    # Créer un nouveau modèle à chaque appel pour éviter l'accumulation de contraintes
    model = cp_model.CpModel()
    
    # Les réglages sont locaux à l'appel : deux générations successives ne se transmettent rien.
    options = resolve_constraints(constraints)
    # Toujours appliquées : une seule affectation par cours, pas de chevauchement de salle,
    # d'enseignant ou de groupe.
    USE_CONSTRAINT_ASSIGN_EACH_COURSE = True
    USE_CONSTRAINT_ROOM_NO_OVERLAP = True
    USE_CONSTRAINT_TEACHER_NO_OVERLAP = True
    USE_CONSTRAINT_STUDENT_NO_OVERLAP = True
    USE_PREF = True

    USE_CONSTRAINT_SATURDAY = options["USE_CONSTRAINT_SATURDAY"]
    USE_CONSTRAINT_INDISPO_TEACHERS = options["USE_CONSTRAINT_INDISPO_TEACHERS"]
    USE_CONSTRAINT_INDISPO_ROOMS = options["USE_CONSTRAINT_INDISPO_ROOMS"]
    USE_CONSTRAINT_ROOM_TOO_SMALL = options["USE_CONSTRAINT_ROOM_TOO_SMALL"]
    USE_CONSTRAINT_ROOM_TOO_SMALL_PC = options["USE_CONSTRAINT_ROOM_TOO_SMALL_PC"]
    USE_CONSTRAINT_REQUIRED_ROOM = options["USE_CONSTRAINT_REQUIRED_ROOM"]
    USE_CONSTRAINT_TEACHER_HOURS_LIMIT = options["USE_CONSTRAINT_TEACHER_HOURS_LIMIT"]
    USE_PREF_CM_MORNING = options["USE_PREF_CM_MORNING"]
    USE_PREF_17_19H = options["USE_PREF_17_19H"]
    USE_PREF_GROUP_COURSES = options["USE_PREF_GROUP_COURSES"]
    USE_PREF_THURSDAY_AFTERNOON = options["USE_PREF_THURSDAY_AFTERNOON"]
    USE_PREF_COURSES_MORNING = options["USE_PREF_COURSES_MORNING"]

    cours_sous_groupes: List[List[str]] = []
    cours_sous_groupes_sets: List[Set[str]] = []
    for c in cours:
        # Pour chaque groupe du cours, on récupère le groupe lui-même + tous ses sous-groupes récursivement
        tous_groupes_concernes: List[str] = []
        groupes_set: Set[str] = set()
        for g in c.groupes:
            tous_groupes_concernes.append(g.nom)
            groupes_set.add(g.nom)
            # Ajouter récursivement tous les sous-groupes
            for sous_groupe in g.get_all_sous_groupes():
                tous_groupes_concernes.append(sous_groupe.nom)
                groupes_set.add(sous_groupe.nom)
        cours_sous_groupes.append(tous_groupes_concernes)
        cours_sous_groupes_sets.append(groupes_set)

    # ------------------------
    # Pré-calculs pour limiter les boucles internes
    # ------------------------
    jour_to_index = {jour: idx for idx, jour in enumerate(jours)}
    pause_indices = {HORAIRE_TO_INDEX[p] for p in pause_interdite if p in HORAIRE_TO_INDEX}

    teacher_unavailability = _build_unavailability_map(
        indisponibilites_enseignants,
        lambda indispo: indispo.enseignant_code,
        "enseignant",
        jour_to_index,
    ) if USE_CONSTRAINT_INDISPO_TEACHERS else {}

    room_unavailability = _build_unavailability_map(
        indisponibilites_salles,
        lambda indispo: indispo.salle_numero,
        "salle",
        jour_to_index,
    ) if USE_CONSTRAINT_INDISPO_ROOMS else {}

    # ------------------------
    # Variables de décision + indexations accélératrices
    # ------------------------
    print("Création des variables...")
    start_vars: Dict[Tuple[int, int, int, str], cp_model.IntVar] = {}
    fixed_courses: List[Dict[str, Any]] = []  # Cours déjà placés (avec day_id et start_time)
    course_assignments: List[List[cp_model.IntVar]] = [[] for _ in cours]
    room_time_usage: DefaultDict[Tuple[int, str], List[List[cp_model.IntVar]]] = defaultdict(
        lambda: [[] for _ in range(CRANEAUX_COUNT)]
    )
    teacher_time_usage: DefaultDict[Tuple[str, int], List[List[cp_model.IntVar]]] = defaultdict(
        lambda: [[] for _ in range(CRANEAUX_COUNT)]
    )
    group_time_usage: DefaultDict[Tuple[str, int], List[List[cp_model.IntVar]]] = defaultdict(
        lambda: [[] for _ in range(CRANEAUX_COUNT)]
    )
    course_day_start_map: DefaultDict[Tuple[int, int, int], List[cp_model.IntVar]] = defaultdict(list)

    penalite_debut: List[cp_model.IntVar] = []
    penalite_tardifs: List[cp_model.IntVar] = []
    penalite_trous: List[cp_model.IntVar] = []
    penalite_jeudi_aprem: List[cp_model.IntVar] = []
    penalite_cm_matin: List[cp_model.IntVar] = []
    penalite_jumelage: List[cp_model.IntVar] = []
    penalite_surplus_capacite: List[Any] = []
    penalite_amphi: List[cp_model.IntVar] = []

    indices_debut = {i for i, h in enumerate(creneaux) if h < "10:30"}
    indices_tardifs = {i for i, h in enumerate(creneaux) if "17:30" <= h <= "19:30"}
    indices_aprem = {i for i, h in enumerate(creneaux) if h >= "12:30"}
    indices_matin = {i for i, h in enumerate(creneaux) if h < "12:00"}
    id_jeudi = jour_to_index.get(Jour.JEUDI, -1)

    # Jumelage (salles/jumelage.py) : un départ possible -> (variable de départ, [(salle, variable)])
    jumelage_vars: Dict[Tuple[int, int, int], Tuple[cp_model.IntVar, List[Tuple[Salle, cp_model.IntVar]]]] = {}
    # Cours jumelés impossibles à placer, avec leur motif (remontés en ROOM_PAIRING)
    jumelage_motifs: Dict[int, str] = {}

    def salle_indisponible(numero: str, id_jour: int, start_idx: int, end_idx: int) -> bool:
        if not USE_CONSTRAINT_INDISPO_ROOMS:
            return False
        salle_slots = room_unavailability.get((numero, id_jour))
        return bool(salle_slots) and _has_overlap(salle_slots, start_idx, end_idx)

    def enregistrer_occupation(
        var: cp_model.IntVar,
        cours_item: Cours,
        id_jour: int,
        start_idx: int,
        slot_range: range,
        teacher_codes: List[str],
        groupes_cours: Set[str],
    ) -> None:
        """Enseignants, public et préférences d'un départ possible : tout sauf la ou les salles."""
        if USE_CONSTRAINT_TEACHER_NO_OVERLAP:
            for teacher_code in teacher_codes:
                teacher_slots = teacher_time_usage[(teacher_code, id_jour)]
                for slot in slot_range:
                    teacher_slots[slot].append(var)

        if USE_CONSTRAINT_STUDENT_NO_OVERLAP:
            for groupe in groupes_cours:
                groupe_slots = group_time_usage[(groupe, id_jour)]
                for slot in slot_range:
                    groupe_slots[slot].append(var)

        if USE_PREF and USE_PREF_COURSES_MORNING and start_idx in indices_debut:
            penalite_debut.append(var)
        if USE_PREF and USE_PREF_17_19H and any(slot in indices_tardifs for slot in slot_range):
            penalite_tardifs.append(var)
        if USE_PREF and USE_PREF_THURSDAY_AFTERNOON and id_jour == id_jeudi and start_idx in indices_aprem:
            penalite_jeudi_aprem.append(var)
        if USE_PREF and USE_PREF_CM_MORNING and cours_item.type == "CM" and start_idx in indices_matin:
            penalite_cm_matin.append(var)

    for id_cours, cours_item in enumerate(cours):
        # Si le cours a déjà un jour et une heure de début, il est déjà placé
        if cours_item.id_jour is not None and cours_item.heure_debut is not None:
            # Normaliser le format de l'heure (enlever les secondes si présentes)
            heure_debut = normalize_time(cours_item.heure_debut)
            
            fixed_courses.append({
                "id_cours": id_cours,
                "cours": cours_item,
                "id_jour": cours_item.id_jour,
                "heure_debut": heure_debut
            })
            print(f"Cours déjà placé: {cours_item.code} - {cours_item.nom_groupe} -> Jour {cours_item.id_jour}, {heure_debut}")
            continue
        effectif = cours_item.effectif
        duree_creneaux = duree_en_creneaux(cours_item.duree)
        if duree_creneaux <= 0:
            continue
        required_rooms = set(cours_item.salles_requises_str or [])
        teacher_codes = cours_item.code_enseignants or []
        groupes_cours = cours_sous_groupes_sets[id_cours]
        ordinateurs_requis = cours_item.ordinateurs_requis

        nb_salles = nb_salles_demandees(cours_item)
        salles_jumelables: List[Salle] = []
        # Au moins un créneau compatible avec l'enseignant et la pause : sert à distinguer un échec
        # dû au jumelage d'un échec dû à autre chose (laissé aux diagnostics habituels).
        creneau_ouvert = False
        if nb_salles > 1:
            salles_jumelables = salles_eligibles(cours_item, salles, USE_CONSTRAINT_REQUIRED_ROOM)
            motif = motif_jumelage_impossible(
                cours_item,
                salles_jumelables,
                USE_CONSTRAINT_ROOM_TOO_SMALL,
                USE_CONSTRAINT_ROOM_TOO_SMALL_PC,
            )
            if motif:
                jumelage_motifs[id_cours] = motif
                continue

        for id_jour, jour in enumerate(jours):
            if jour == Jour.SAMEDI and USE_CONSTRAINT_SATURDAY:
                continue

            for start_idx in range(0, CRANEAUX_COUNT - duree_creneaux + 1):
                end_idx = start_idx + duree_creneaux
                slot_range = range(start_idx, end_idx)
                if any(slot in pause_indices for slot in slot_range):
                    continue

                if USE_CONSTRAINT_INDISPO_TEACHERS:
                    teacher_blocked = False
                    for teacher_code in teacher_codes:
                        slots = teacher_unavailability.get((teacher_code, id_jour))
                        if slots and _has_overlap(slots, start_idx, end_idx):
                            teacher_blocked = True
                            break
                    if teacher_blocked:
                        continue

                horaire = creneaux[start_idx]

                if nb_salles > 1:
                    # Cours jumelé : un départ, puis N salles choisies parmi celles libres à ce créneau.
                    creneau_ouvert = True
                    salles_libres = [
                        s for s in salles_jumelables
                        if salle_autorisee_pour_cours(cours_item, s)
                        and not salle_indisponible(s.numero, id_jour, start_idx, end_idx)
                    ]
                    if not creneau_jumelable(
                        cours_item, salles_libres, USE_CONSTRAINT_ROOM_TOO_SMALL, USE_CONSTRAINT_ROOM_TOO_SMALL_PC
                    ):
                        continue

                    depart = model.NewBoolVar(f"{cours_item.code}_{cours_item.nom_groupe}_{jour}_{horaire}_jumele")
                    salles_choisies = [
                        (s, model.NewBoolVar(f"{cours_item.code}_{cours_item.nom_groupe}_{jour}_{horaire}_{s.numero}"))
                        for s in salles_libres
                    ]
                    contraindre_jumelage(
                        model,
                        depart,
                        salles_choisies,
                        cours_item,
                        USE_CONSTRAINT_ROOM_TOO_SMALL,
                        USE_CONSTRAINT_ROOM_TOO_SMALL_PC,
                    )
                    jumelage_vars[(id_cours, id_jour, start_idx)] = (depart, salles_choisies)
                    course_assignments[id_cours].append(depart)
                    course_day_start_map[(id_cours, id_jour, start_idx)].append(depart)
                    penalite_jumelage.append(depart)
                    # Minimiser le surplus de capacité cumulée des salles jumelées
                    penalite_surplus_capacite.append(
                        sum(s.capacite * var_salle for s, var_salle in salles_choisies) - cours_item.effectif * depart
                    )
                    for s, var_salle in salles_choisies:
                        if est_un_amphi(s):
                            penalite_amphi.append(var_salle)

                    if USE_CONSTRAINT_ROOM_NO_OVERLAP:
                        for s, var_salle in salles_choisies:
                            room_slots = room_time_usage[(id_jour, s.numero)]
                            for slot in slot_range:
                                room_slots[slot].append(var_salle)

                    enregistrer_occupation(
                        depart, cours_item, id_jour, start_idx, slot_range, teacher_codes, groupes_cours
                    )

                # Option mono-salle (1 seule salle) :
                # Toujours proposée si une salle seule disponible suffit à elle-même pour accueillir
                # l'effectif. Elle n'a aucune pénalité de jumelage, donc CP-SAT la choisira en priorité
                # absolue face au jumelage si elle est libre.
                for salle in salles:
                    # Contrainte stricte : les amphis sont strictement réservés aux promotions complètes
                    if not salle_autorisee_pour_cours(cours_item, salle):
                        continue
                    if USE_CONSTRAINT_ROOM_TOO_SMALL and effectif > salle.capacite:
                        continue
                    if USE_CONSTRAINT_REQUIRED_ROOM and required_rooms and salle.numero not in required_rooms:
                        continue
                    if USE_CONSTRAINT_ROOM_TOO_SMALL_PC and ordinateurs_requis and salle.ordinateurs < effectif / 2:
                        continue
                    if salle_indisponible(salle.numero, id_jour, start_idx, end_idx):
                        continue

                    key = (id_cours, id_jour, start_idx, salle.numero)
                    var = model.NewBoolVar(
                        f"{cours_item.code}_{cours_item.nom_groupe}_{jour}_{horaire}_{salle.numero}"
                    )
                    start_vars[key] = var
                    course_assignments[id_cours].append(var)
                    course_day_start_map[(id_cours, id_jour, start_idx)].append(var)

                    # Optimisation de la taille : pénaliser le surplus de places pour loger les petits
                    # groupes dans les plus petites salles adaptées selon le nombre de places
                    surplus = surplus_capacite_salle(cours_item, salle)
                    if surplus > 0:
                        penalite_surplus_capacite.append(surplus * var)

                    # Prioriser avant tout les salles non-amphis : pénaliser l'utilisation d'un amphi
                    if est_un_amphi(salle):
                        penalite_amphi.append(var)

                    if USE_CONSTRAINT_ROOM_NO_OVERLAP:
                        room_slots = room_time_usage[(id_jour, salle.numero)]
                        for slot in slot_range:
                            room_slots[slot].append(var)

                    enregistrer_occupation(
                        var, cours_item, id_jour, start_idx, slot_range, teacher_codes, groupes_cours
                    )

        if nb_salles > 1 and creneau_ouvert and not course_assignments[id_cours]:
            # Des créneaux convenaient à l'enseignant, mais jamais avec N salles libres ensemble.
            jumelage_motifs[id_cours] = motif_aucun_creneau_commun(cours_item)

    if USE_PREF and USE_PREF_GROUP_COURSES:
        for (course_id, day_idx, start_idx), vars_list in course_day_start_map.items():
            if start_idx + 1 < CRANEAUX_COUNT and (course_id, day_idx, start_idx + 1) not in course_day_start_map:
                penalite_trous.extend(vars_list)

    # ------------------------
    # Bloquer les créneaux occupés par les cours déjà placés
    # ------------------------
    for fixed in fixed_courses:
        c = fixed["cours"]
        id_jour = fixed["id_jour"]
        heure_debut = fixed["heure_debut"]
        
        start_idx = HORAIRE_TO_INDEX.get(heure_debut)
        if start_idx is None:
            print(f"Erreur: Créneau {heure_debut} non trouvé pour cours fixé {c.code}")
            continue
        
        duree_creneaux = duree_en_creneaux(c.duree)
        end_idx = start_idx + duree_creneaux
        slot_range = range(start_idx, min(end_idx, CRANEAUX_COUNT))
        
        teacher_codes = c.code_enseignants or []
        groupes_cours = cours_sous_groupes_sets[fixed["id_cours"]]
        
        # Bloquer les enseignants pour ce créneau
        if USE_CONSTRAINT_TEACHER_NO_OVERLAP:
            for teacher_code in teacher_codes:
                teacher_slots = teacher_time_usage[(teacher_code, id_jour)]
                for slot in slot_range:
                    # Ajouter une variable fixée à 1 pour bloquer ce créneau
                    fixed_var = model.NewConstant(1)
                    teacher_slots[slot].append(fixed_var)
        
        # Bloquer les groupes pour ce créneau
        if USE_CONSTRAINT_STUDENT_NO_OVERLAP:
            for groupe in groupes_cours:
                groupe_slots = group_time_usage[(groupe, id_jour)]
                for slot in slot_range:
                    fixed_var = model.NewConstant(1)
                    groupe_slots[slot].append(fixed_var)
        
        # Bloquer les salles déjà utilisées par ce cours
        if USE_CONSTRAINT_ROOM_NO_OVERLAP and c.salles_requises:
            for salle in c.salles_requises:
                room_slots = room_time_usage[(id_jour, salle.numero)]
                for slot in slot_range:
                    fixed_var = model.NewConstant(1)
                    room_slots[slot].append(fixed_var)

    # ------------------------
    # Contraintes TODO
    #
    # Chaque cours doit être placé exactement une fois
    # Un prof ne peut pas donner 2 cours en même temps
    # Empêcher chevauchement étudiant (années/groupes/sous-groupes)
    # Affecter le nombre de salles nécessaires par cours (jumelage : salles/jumelage.py)
    # Liste de contrainte sur les profs (horaires) TODO
    # Liste de contrainte sur les salles (horaires) TODO
    # ------------------------
    
    # Ensemble des IDs de cours déjà placés (fixés)
    fixed_course_ids = {fixed["id_cours"] for fixed in fixed_courses}
    
    # Debug: afficher le nombre de variables par cours
    for id_cours, vars_list in enumerate(course_assignments):
        if id_cours not in fixed_course_ids:
            c = cours[id_cours]
            if len(vars_list) == 0:
                print(f"ATTENTION: Cours {c.id} ({c.code} - {c.nom_groupe}) n'a AUCUNE variable de décision créée!")
            else:
                print(f"Cours {c.id} ({c.code} - {c.nom_groupe}): {len(vars_list)} variables")
    
    print("Ajout des contraintes...")
    if USE_CONSTRAINT_ASSIGN_EACH_COURSE:
        for id_cours, vars_list in enumerate(course_assignments):
            # Ignorer les cours déjà placés (leur liste est vide)
            if id_cours in fixed_course_ids:
                continue
            if len(vars_list) > 0:
                model.Add(sum(vars_list) == 1)
            else:
                # Cours sans variables = impossible à placer, on le signale
                c = cours[id_cours]
                print(f"Cours {c.id} ({c.code}) ignoré car aucune variable possible")

    if USE_CONSTRAINT_ROOM_NO_OVERLAP:
        for slot_lists in room_time_usage.values():
            for vars_in_slot in slot_lists:
                if len(vars_in_slot) > 1:
                    model.Add(sum(vars_in_slot) <= 1)

    if USE_CONSTRAINT_TEACHER_NO_OVERLAP:
        for slot_lists in teacher_time_usage.values():
            for vars_in_slot in slot_lists:
                if len(vars_in_slot) > 1:
                    model.Add(sum(vars_in_slot) <= 1)

    if USE_CONSTRAINT_STUDENT_NO_OVERLAP:
        for slot_lists in group_time_usage.values():
            for vars_in_slot in slot_lists:
                if len(vars_in_slot) > 1:
                    model.Add(sum(vars_in_slot) <= 1)

    if USE_CONSTRAINT_TEACHER_HOURS_LIMIT:
        STATUS_LIMITS = {
            "RESEARCHER": 15 * 60,
            "CONTRACTOR": 20 * 60,
            "STAFF": 35 * 60,
            "OTHER": 35 * 60,
        }
        
        teacher_by_id = {}
        for c in cours:
            for e in c.enseignants:
                teacher_by_id[e.id] = e
                
        for e in teacher_by_id.values():
            limit = STATUS_LIMITS.get(e.status, 35 * 60)
            
            fixed_duration = 0
            for fixed in fixed_courses:
                fc = fixed["cours"]
                if e.id in [te.id for te in fc.enseignants]:
                    fixed_duration += int(fc.duree * 60)
                    
            var_duration_expr = []
            for id_cours, vars_list in enumerate(course_assignments):
                if id_cours in fixed_course_ids:
                    continue
                c = cours[id_cours]
                if len(vars_list) > 0 and e.id in [te.id for te in c.enseignants]:
                    var_duration_expr.append(int(c.duree * 60) * sum(vars_list))
                    
            if var_duration_expr:
                model.Add(fixed_duration + sum(var_duration_expr) <= limit)

    # ------------------------
    # Préférences
    # 
    # Favoriser les cours en début de journée TODO
    # Éviter les cours tardifs (17h30-19h30)
    # Grouper les cours d'une même journée TODO
    # Pas de cours le jeudi aprèm TODO  
    # ------------------------


    if USE_PREF:
        print("Ajout des préférences...")
        if USE_PREF_COURSES_MORNING:
            print("- Favoriser les cours le matin")
        if USE_PREF_17_19H:
            print("- Éviter les cours tardifs (17h30-19h30)")
        if USE_PREF_GROUP_COURSES:
            print("- Grouper les cours d'une même journée")
        if USE_PREF_THURSDAY_AFTERNOON:
            print("- Pas de cours le jeudi après-midi")
        if USE_PREF_CM_MORNING:
            print("- Favoriser les CM le matin")

        model.Minimize(
            100 * sum(penalite_jumelage)
            + POIDS_PREFERENCE_NON_AMPHI * sum(penalite_amphi)
            + sum(penalite_surplus_capacite)
            + 10 * sum(penalite_tardifs)
            - 5 * sum(penalite_debut)
            + 3 * sum(penalite_trous)
            + 8 * sum(penalite_jeudi_aprem)
            - 10 * sum(penalite_cm_matin)
        )
    elif penalite_jumelage or penalite_surplus_capacite or penalite_amphi:
        model.Minimize(
            100 * sum(penalite_jumelage)
            + POIDS_PREFERENCE_NON_AMPHI * sum(penalite_amphi)
            + sum(penalite_surplus_capacite)
        )



    # ------------------------
    # Solveur 
    # ------------------------
    print("Résolution...")
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 30.0  # Laisse le temps au solveur de trouver une solution complète
    status = solver.Solve(model)

    # ------------------------
    # Résultats
    # ------------------------
    edt_json: List[Dict[str, Any]] = []
    errors: List[Dict[str, Any]] = []
    cours_places: set[int] = set()  # Pour tracker les cours qui ont été placés

    if status in [cp_model.OPTIMAL, cp_model.FEASIBLE]:
        for (id_cours, id_jour, start, salle_numero), var in start_vars.items():
            if solver.Value(var) == 1:
                c: Cours = cours[id_cours]
                cours_places.add(id_cours)
                
                duree_creneaux_item = duree_en_creneaux(c.duree)
                debut = creneaux[start]
                fin = _heure_fin(start, duree_creneaux_item)
                print(f"({c.code} - {c.nom_groupe}, "
                    f"{c.effectif} pers) avec {c.nom_enseignants} -> "
                    f"{jours[id_jour].value} {debut}-{fin} ({salle_numero})")

                # Trouver l'ID de la salle à partir de son numéro
                salle_obj = next((s for s in salles if s.numero == salle_numero), None)
                salle_id = salle_obj.id if salle_obj else None

                edt_json.append(_evenement(c, id_jour, debut, fin, [salle_id] if salle_id else []))

        # Cours jumelés : un seul événement, qui porte toutes ses salles
        for (id_cours, id_jour, start), (depart, salles_choisies) in jumelage_vars.items():
            if solver.Value(depart) != 1:
                continue
            c = cours[id_cours]
            cours_places.add(id_cours)
            salles_prises = [s for s, var_salle in salles_choisies if solver.Value(var_salle) == 1]

            debut = creneaux[start]
            fin = _heure_fin(start, duree_en_creneaux(c.duree))
            print(f"({c.code} - {c.nom_groupe}, "
                f"{c.effectif} pers) avec {c.nom_enseignants} -> "
                f"{jours[id_jour].value} {debut}-{fin} (jumelé : {', '.join(s.numero for s in salles_prises)})")

            edt_json.append(_evenement(c, id_jour, debut, fin, [s.id for s in salles_prises]))
        
        # Ajouter les cours déjà placés (fixés) aux résultats
        for fixed in fixed_courses:
            c = fixed["cours"]
            id_jour = fixed["id_jour"]
            heure_debut = fixed["heure_debut"]
            cours_places.add(fixed["id_cours"])
            
            start_idx = HORAIRE_TO_INDEX.get(heure_debut)
            if start_idx is None:
                continue
            
            duree_creneaux_item = duree_en_creneaux(c.duree)
            fin_idx = start_idx + duree_creneaux_item - 1
            if fin_idx >= CRANEAUX_COUNT:
                fin_idx = CRANEAUX_COUNT - 1
            fin = creneaux[fin_idx]
            fin_dt = datetime.datetime.strptime(fin, "%H:%M")
            fin_dt += datetime.timedelta(minutes=30)
            fin = fin_dt.strftime("%H:%M")
            
            print(f"(Cours fixé: {c.code} - {c.nom_groupe}, "
                f"{c.effectif} pers) avec {c.nom_enseignants} -> "
                f"{jours[id_jour].value} {heure_debut}-{fin}")
            
            # Récupérer les IDs des enseignants
            enseignant_ids = [ens.id for ens in c.enseignants]
            
            # Récupérer les IDs des salles déjà assignées
            salle_ids = [s.id for s in c.salles_requises] if c.salles_requises else []
            
            # Récupérer les IDs des groupes concernés
            promotion_id = None
            group_id = None
            subgroup_id = None
            
            if c.groupes:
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
            
            edt_json.append({
                "slotId": c.id,
                "teacherIds": enseignant_ids,
                "roomIds": salle_ids,
                "startTime": heure_debut,
                "endTime": fin,
                "dayIndex": id_jour,
                "promotionId": promotion_id,
                "groupId": group_id,
                "subgroupId": subgroup_id,
                "teachingId": c.matiere.id if hasattr(c.matiere, 'id') else None,
                "duration": c.duree,
                "type": c.type,
                "isNeutralized": getattr(c, 'is_neutralized', False),
                "isEvaluation": getattr(c, 'is_evaluation', False),
                "isReplaced": getattr(c, 'is_replaced', False),
                "isFixed": True,
            })
    else:
        # Ensemble des IDs de cours déjà placés (fixés) - les marquer comme placés
        fixed_course_ids = {fixed["id_cours"] for fixed in fixed_courses}
        cours_places.update(fixed_course_ids)

        for id_cours, c in enumerate(cours):
            # Ignorer les cours déjà placés (fixés)
            if id_cours in fixed_course_ids:
                continue
            # Déjà expliqués par le jumelage (ajoutés plus bas)
            if id_cours in jumelage_motifs:
                continue

            code, reason = diagnostiquer_cours(c, salles, indisponibilites_salles, indisponibilites_enseignants, options)
            errors.append({
                "slotId": c.id,
                "courseCode": c.code,
                "group": c.nom_groupe,
                "teacherIds": [e.id for e in c.enseignants],
                "roomIds": None,
                "startTime": None,
                "endTime": None,
                "dayIndex": None,
                "status": "UNSCHEDULED",
                "code": code,
                "reason": reason,
            })
            cours_places.add(id_cours)

    # Cours jumelés impossibles à placer : motif connu avant même la résolution
    for id_cours, motif in jumelage_motifs.items():
        c = cours[id_cours]
        cours_places.add(id_cours)
        print(f"Cours non placé (jumelage) : {c.id} - {c.code} ({c.nom_groupe}) : {motif}")
        errors.append({
            "slotId": c.id,
            "courseCode": c.code,
            "group": c.nom_groupe,
            "teacherIds": [e.id for e in c.enseignants],
            "status": "UNSCHEDULED",
            "code": CODE_JUMELAGE,
            "reason": f"{c.id} ({c.nom_groupe}) : {motif}",
        })
    
    # Ajouter les cours non placés avec diagnostic précis
    for id_cours, c in enumerate(cours):
        if id_cours not in cours_places:
            print(f"Cours non placé : {c.id} - {c.code} ({c.nom_groupe})")
            code, reason = diagnostiquer_cours(c, salles, indisponibilites_salles, indisponibilites_enseignants, options)
            errors.append({
                "slotId": c.id,
                "courseCode": c.code,
                "group": c.nom_groupe,
                "teacherIds": [e.id for e in c.enseignants],
                "status": "UNSCHEDULED",
                "code": code,
                "reason": reason,
            })
    
    if FILE_NAME:
        with open(FILE_NAME, "w", encoding="utf-8") as f:
            json.dump({"events": edt_json, "errors": errors}, f, ensure_ascii=False, indent=4)
        print(f"Résultats sauvegardés dans {FILE_NAME}")
                
    tac = datetime.datetime.now()
    print(f"Durée totale : {tac - tic}")
    
    return {
        "events": edt_json,
        "errors": errors
    }