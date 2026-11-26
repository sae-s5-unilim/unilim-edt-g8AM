"""
Contraintes et préférences réglables depuis l'écran de génération.

Les identifiants sont ceux de `packages/shared/src/generation.ts` (stockés tels quels dans les demandes
de génération) et les valeurs ci-dessous en sont les valeurs par défaut : un test vérifie qu'elles ne
divergent pas. Une clé absente d'une demande prend sa valeur par défaut.
"""

from __future__ import annotations

from dataclasses import dataclass, field

# Attention au sens de USE_CONSTRAINT_SATURDAY : activée, elle INTERDIT le samedi (« Pas de samedi »).
DEFAULT_CONSTRAINTS: dict[str, bool] = {
    "USE_CONSTRAINT_SATURDAY": True,
    "USE_CONSTRAINT_INDISPO_TEACHERS": True,
    "USE_CONSTRAINT_INDISPO_ROOMS": True,
    "USE_CONSTRAINT_ROOM_TOO_SMALL": True,
    "USE_CONSTRAINT_ROOM_TOO_SMALL_PC": True,
    "USE_CONSTRAINT_REQUIRED_ROOM": True,
    "USE_CONSTRAINT_TEACHER_HOURS_LIMIT": True,
    "USE_CONSTRAINT_TEACHER_DAILY_HOURS_LIMIT": True,
    "USE_CONSTRAINT_TEACHER_CONSECUTIVE_LIMIT": True,
    "USE_PREF_CM_MORNING": False,
    "USE_PREF_17_19H": True,
    "USE_PREF_GROUP_COURSES": False,
    "USE_PREF_THURSDAY_AFTERNOON": True,
    "USE_PREF_COURSES_MORNING": False,
    "USE_PREF_TEACHER_SAME_ROOM": True,
    "USE_PREF_GROUP_SAME_ROOM": False,
    "USE_PREF_SAME_AS_PREVIOUS_WEEK": True,
    "USE_PREF_EVITER_TROUS": True,
    "USE_PREF_EVITER_TROUS_ENSEIGNANT": True,
    "USE_PREF_CM_BEFORE_TD_TP": True,
    "USE_PREF_TEACHER_FEW_DAYS": True,
    "USE_PREF_CM_DAILY_LIMIT": True,
}

# Réglages numériques d'une génération (clés de `parameters`, comme dans packages/shared). Une clé
# absente ou invalide prend sa valeur par défaut.
DEFAULT_CM_MAX_HOURS_PER_DAY = 6.0
DEFAULT_MAX_TOLERATED_GAP_MINUTES = 0


def resolve_constraints(constraints: dict[str, bool] | None) -> dict[str, bool]:
    """Valeurs par défaut, complétées par celles de la demande ; une clé inconnue est ignorée."""
    resolved = dict(DEFAULT_CONSTRAINTS)
    for key, value in (constraints or {}).items():
        if key in resolved:
            resolved[key] = bool(value)
        else:
            print(f"Contrainte inconnue ignorée : {key}")
    return resolved


@dataclass(frozen=True)
class Options:
    """
    Les réglages d'une génération. Un champ par identifiant : `USE_CONSTRAINT_SATURDAY` devient
    `constraint_saturday`. Une faute de frappe sur un nom est une erreur, pas un `False` silencieux.
    """

    constraint_saturday: bool
    constraint_indispo_teachers: bool
    constraint_indispo_rooms: bool
    constraint_room_too_small: bool
    constraint_room_too_small_pc: bool
    constraint_required_room: bool
    constraint_teacher_hours_limit: bool
    constraint_teacher_daily_hours_limit: bool
    constraint_teacher_consecutive_limit: bool
    pref_cm_morning: bool
    pref_17_19h: bool
    pref_group_courses: bool
    pref_thursday_afternoon: bool
    pref_courses_morning: bool
    pref_teacher_same_room: bool
    pref_group_same_room: bool
    pref_same_as_previous_week: bool
    pref_eviter_trous: bool
    pref_eviter_trous_enseignant: bool
    pref_cm_before_td_tp: bool
    pref_teacher_few_days: bool
    pref_cm_daily_limit: bool
    jours_feries: frozenset[int] = field(default_factory=frozenset)
    # Heures de CM par jour au-delà desquelles la répartition est pénalisée, en créneaux de 30 min
    cm_max_creneaux_par_jour: int = int(DEFAULT_CM_MAX_HOURS_PER_DAY * 2)
    # Durée de trou tolérée entre deux cours, en créneaux de 30 min (0 = aucun trou toléré)
    trou_tolere_creneaux: int = DEFAULT_MAX_TOLERATED_GAP_MINUTES // 30

    @classmethod
    def depuis_demande(
        cls,
        constraints: dict[str, bool] | None,
        jours_feries: set[int] | frozenset[int] | None = None,
        parametres: dict[str, float] | None = None,
    ) -> Options:
        resolved = resolve_constraints(constraints)
        return cls(
            **{key.removeprefix("USE_").lower(): value for key, value in resolved.items()},
            jours_feries=frozenset(jours_feries) if jours_feries else frozenset(),
            cm_max_creneaux_par_jour=_creneaux_par_jour(
                (parametres or {}).get("cmMaxHoursPerDay"), DEFAULT_CM_MAX_HOURS_PER_DAY
            ),
            trou_tolere_creneaux=_creneaux_toleres(
                (parametres or {}).get("maxToleratedGapMinutes"),
                DEFAULT_MAX_TOLERATED_GAP_MINUTES,
            ),
        )


def _creneaux_par_jour(heures: float | None, par_defaut: float) -> int:
    """Heures -> créneaux de 30 min ; une valeur absente, négative ou non numérique revient au défaut."""
    if isinstance(heures, bool) or not isinstance(heures, (int, float)) or heures <= 0:
        heures = par_defaut
    return max(1, round(heures * 2))


def _creneaux_toleres(minutes: float | None, par_defaut: int) -> int:
    """Minutes -> créneaux de 30 min ; une valeur absente, négative ou non numérique revient au défaut."""
    if isinstance(minutes, bool) or not isinstance(minutes, (int, float)) or minutes < 0:
        minutes = par_defaut
    return max(0, round(minutes / 30))
