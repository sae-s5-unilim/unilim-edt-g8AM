"""La grille horaire : jours ouvrés, créneaux de 30 min de 08:00 à 19:30, pause déjeuner."""

from __future__ import annotations

import datetime
import math

from models.jours import Jour

jours = [Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
JOUR_TO_INDEX: dict[Jour, int] = {jour: idx for idx, jour in enumerate(jours)}
ID_JEUDI = JOUR_TO_INDEX.get(Jour.JEUDI, -1)

# Créneaux horaires de 30 min de 8h à 19h30
creneaux = [
    "08:00",
    "08:30",
    "09:00",
    "09:30",
    "10:00",
    "10:30",
    "11:00",
    "11:30",
    "12:00",
    "12:30",
    "13:00",
    "13:30",
    "14:00",
    "14:30",
    "15:00",
    "15:30",
    "16:00",
    "16:30",
    "17:00",
    "17:30",
    "18:00",
    "18:30",
    "19:00",
]

CRANEAUX_COUNT = len(creneaux)
HORAIRE_TO_INDEX = {horaire: idx for idx, horaire in enumerate(creneaux)}
# Ajouter aussi le format HH:MM:SS pour compatibilité avec l'API
HORAIRE_TO_INDEX.update({f"{horaire}:00": idx for idx, horaire in enumerate(creneaux)})


def indices_pause(debut: str, fin: str) -> set[int]:
    """Créneaux de 30 min de la fenêtre de pause déjeuner [debut, fin[, ex. 12:00-14:00."""
    return {idx for idx, horaire in enumerate(creneaux) if debut <= horaire < fin}


def garde_une_pause(occupes: set[int], fenetre: set[int], nb_creneaux: int) -> bool:
    """Vrai si `occupes` laisse au moins `nb_creneaux` créneaux libres d'affilée dans `fenetre`."""
    libres_d_affilee = 0
    for idx in sorted(fenetre):
        libres_d_affilee = 0 if idx in occupes else libres_d_affilee + 1
        if libres_d_affilee >= nb_creneaux:
            return True
    return False


# Pause déjeuner de l'année (#232), lue en base (`years.lunch_start_time`, `lunch_end_time`,
# `lunch_minutes`) : du lundi au vendredi, chaque groupe et chaque enseignant garde au moins
# `lunch_minutes` libres d'affilée dans la fenêtre. Valeur d'une année créée sans la préciser :
# 1 h entre 12:00 et 14:00. Pas de pause le samedi.
PAUSE_PAR_DEFAUT = ("12:00", "14:00", 60)
PAUSE_INDICES: set[int] = indices_pause(PAUSE_PAR_DEFAUT[0], PAUSE_PAR_DEFAUT[1])

# Le samedi ferme à 13:00, comme dans l'API et le front (`SATURDAY_CLOSING_TIME`, packages/shared) :
# aucun cours ne finit après ce créneau (borne de fin exclue).
FIN_SAMEDI = HORAIRE_TO_INDEX["13:00"]

# Plages utilisées par les préférences
INDICES_DEBUT = {i for i, h in enumerate(creneaux) if h < "10:30"}
INDICES_TARDIFS = {i for i, h in enumerate(creneaux) if "17:30" <= h <= "19:30"}
INDICES_APREM = {i for i, h in enumerate(creneaux) if h >= "12:30"}
INDICES_MATIN = {i for i, h in enumerate(creneaux) if h < "12:00"}

MOTIF_DUREE_INVALIDE = (
    "Durée nulle ou négative : le cours ne peut pas être placé (durée minimale : 30 min)."
)


def normalize_time(time_str: str) -> str:
    """Normalise une heure au format HH:MM (enlève les secondes si présentes)."""
    if time_str and len(time_str) > 5:
        return time_str[:5]
    return time_str


def minutes_depuis_ouverture(heure: str) -> int | None:
    """« HH:MM » ou « HH:MM:SS » -> minutes écoulées depuis 08:00, ou None si illisible."""
    try:
        heures, minutes = normalize_time(heure).split(":")
        return int(heures) * 60 + int(minutes) - 8 * 60
    except (AttributeError, ValueError):
        return None


def index_debut(heure: str) -> int | None:
    """Premier créneau touché par une heure de début : une heure hors grille est arrondie vers le bas."""
    minutes = minutes_depuis_ouverture(heure)
    if minutes is None or minutes < 0 or minutes >= CRANEAUX_COUNT * 30:
        return None
    return minutes // 30


def index_fin(heure: str) -> int | None:
    """
    Borne de fin **exclue** : « 19:30 » vaut CRANEAUX_COUNT, et une heure hors grille est arrondie
    vers le haut, du côté prudent (ne jamais libérer un créneau que la plage touche).
    """
    minutes = minutes_depuis_ouverture(heure)
    if minutes is None or minutes <= 0:
        return None
    return min(-(-minutes // 30), CRANEAUX_COUNT)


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


def heure_fin(start_idx: int, duree_creneaux: int) -> str:
    """Heure de fin « HH:MM » d'un cours qui commence au créneau start_idx."""
    fin = datetime.datetime.strptime(creneaux[start_idx + duree_creneaux - 1], "%H:%M")
    return (fin + datetime.timedelta(minutes=30)).strftime("%H:%M")


def heure_fin_bornee(start_idx: int, duree_creneaux: int) -> str:
    """Comme `heure_fin`, mais un cours qui déborde de la grille s'arrête à 19:30 (cours déjà placés)."""
    fin_idx = min(start_idx + duree_creneaux - 1, CRANEAUX_COUNT - 1)
    fin = datetime.datetime.strptime(creneaux[fin_idx], "%H:%M")
    return (fin + datetime.timedelta(minutes=30)).strftime("%H:%M")
