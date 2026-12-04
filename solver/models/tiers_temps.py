"""
Durée qu'occupe une évaluation avec tiers temps, même règle que `dureeReservee` de
`packages/shared/src/tiersTemps.ts` : la durée saisie pour un cours ordinaire ou une évaluation
dont le tiers temps est compris ; sinon la durée avec tiers temps, arrondie au multiple de
30 minutes supérieur. Le solveur réserve cette durée pour le public, les enseignants et les
salles ; la durée enregistrée reste celle du créneau.
"""

import math

GRILLE_MINUTES = 30


def duree_reservee_minutes(
    duree_minutes: int,
    est_evaluation: bool,
    tiers_temps_compris: bool,
    tiers_temps_saisi: int | None,
) -> int:
    if not est_evaluation or tiers_temps_compris:
        return duree_minutes
    tiers_temps = tiers_temps_saisi if tiers_temps_saisi is not None else duree_minutes / 3
    if tiers_temps <= 0:
        return duree_minutes
    return math.ceil((duree_minutes + tiers_temps) / GRILLE_MINUTES) * GRILLE_MINUTES


def duree_reservee_sql(alias: str) -> str:
    """La même règle en SQL, pour un cours placé (`timetable_entries`) désigné par `alias`."""
    d = f"{alias}.duration_minutes"
    return (
        f"(CASE WHEN NOT {alias}.is_evaluation OR {alias}.is_extra_time_included"
        f" OR COALESCE({alias}.extra_time_minutes, {d} / 3) <= 0 THEN {d}"
        f" ELSE (CEIL(({d} + COALESCE({alias}.extra_time_minutes, {d} / 3))"
        f" / {GRILLE_MINUTES}.0) * {GRILLE_MINUTES})::int END)"
    )
