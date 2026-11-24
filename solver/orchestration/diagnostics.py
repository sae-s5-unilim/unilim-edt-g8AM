"""Pourquoi un cours n'a pas pu être placé : les contraintes sont retirées une à une jusqu'au blocage."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from models.cours import Cours
from models.enseignant import Enseignant
from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle
from models.jours import Jour
from models.salle import Salle
from orchestration.contraintes import LIMITE_PAR_DEFAUT, STATUS_LIMITS
from orchestration.grille import (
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
from salles.jumelage import est_jumele
from salles.optimisation import est_promotion_complete, est_un_amphi

# Statut de l'enseignant tel qu'on l'écrit dans un motif
LIBELLES_STATUT: dict[str, str] = {
    "RESEARCHER": "chercheur",
    "CONTRACTOR": "vacataire",
    "STAFF": "personnel",
    "OTHER": "autre statut",
}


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
        plafond = STATUS_LIMITS.get(e.status, LIMITE_PAR_DEFAUT) / 60
        demandees = charges.get(e.id, 0.0)
        if demandees > plafond:
            statut = LIBELLES_STATUT.get(e.status, "autre statut")
            return (
                f"{c.id} ({c.nom_groupe}) : Bloqué par le PLAFOND HORAIRE de {e.code} "
                f"({demandees:g} h de cours demandées cette semaine pour un plafond de {plafond:g} h, "
                f"{statut}) : tous ses cours ne peuvent pas être placés."
            )
    return None


def _plage_pause(pause_indices: set[int]) -> str:
    """« 12:00-13:30 » à partir des créneaux de la pause."""
    if not pause_indices:
        return "(aucune)"
    return f"{creneaux[min(pause_indices)]}-{heure_fin(max(pause_indices), 1)}"


Candidat = tuple[int, int, Salle]
"""Un placement envisagé : (indice du jour, créneau de départ, salle)."""

Motif = tuple[str, str]
"""(code, explication) d'un cours qui ne peut pas être placé."""


@dataclass(frozen=True)
class _Diagnostic:
    """Ce que chaque test du diagnostic lit : le cours, sa durée en créneaux et la demande."""

    cours: Cours
    duree: int
    indispos: Indisponibilites
    options: Options
    pause_indices: set[int]
    pause_creneaux: int

    def motif(self, code: str, explication: str) -> Motif:
        return (code, f"{self.cours.id} ({self.cours.nom_groupe}) : {explication}")

    def touche(self, ind: IndisponibiliteEnseignant | IndisponibiliteSalle, cand: Candidat) -> bool:
        """L'indisponibilité tombe-t-elle sur le jour et les créneaux du placement ?"""
        id_j, start, _ = cand
        return ind.jour == jours[id_j] and plage_touche(
            start, start + self.duree, ind.creneau_debut, ind.creneau_fin
        )


Resultat = tuple[list[Candidat], Motif | None]
"""Les placements qui restent après un test, et le motif du blocage s'il n'en reste aucun."""


def _filtrer(
    candidats: list[Candidat], garder: Callable[[Candidat], bool], motif: Callable[[], Motif]
) -> Resultat:
    """Garde les placements qui passent le test ; le motif n'est écrit que s'il n'en reste aucun."""
    restants = [x for x in candidats if garder(x)]
    return restants, (None if restants else motif())


def _test_samedi(d: _Diagnostic, candidats: list[Candidat]) -> Resultat:
    if not d.options.constraint_saturday:
        return candidats, None
    return _filtrer(
        candidats,
        lambda x: jours[x[0]] != Jour.SAMEDI,
        lambda: d.motif(
            "CONSTRAINT_SATURDAY",
            "Bloqué par CONTRAINTE SAMEDI (Cours trop long ou pas de place en semaine).",
        ),
    )


def _test_pause_dejeuner(d: _Diagnostic, candidats: list[Candidat]) -> Resultat:
    # Pause déjeuner de l'année, du lundi au vendredi seulement : le cours seul doit en
    # laisser une dans la fenêtre
    def garde_la_pause(x: Candidat) -> bool:
        id_j, start, _ = x
        return jours[id_j] == Jour.SAMEDI or garde_une_pause(
            set(range(start, start + d.duree)), d.pause_indices, d.pause_creneaux
        )

    return _filtrer(
        candidats,
        garde_la_pause,
        lambda: d.motif(
            "CONSTRAINT_LUNCH",
            f"Bloqué par PAUSE DÉJEUNER (Durée {d.cours.duree * 60}min impossible à caser sans supprimer la pause de {d.pause_creneaux * 30} min entre {_plage_pause(d.pause_indices)}).",
        ),
    )


def _test_amphi(d: _Diagnostic, candidats: list[Candidat]) -> Resultat:
    if est_promotion_complete(d.cours):
        return candidats, None
    hors_amphi = [x for x in candidats if not est_un_amphi(x[2])]
    if not hors_amphi and candidats:
        return hors_amphi, d.motif(
            "CONSTRAINT_AMPHI_RESERVED",
            "Bloqué par CONTRAINTE AMPHI (Seuls des amphis sont disponibles, mais réservés aux promotions complètes).",
        )
    return hors_amphi, None


def _test_taille_salle(d: _Diagnostic, candidats: list[Candidat]) -> Resultat:
    c = d.cours
    if not d.options.constraint_room_too_small or est_jumele(c):
        return candidats, None
    return _filtrer(
        candidats,
        lambda x: x[2].capacite >= c.effectif,
        lambda: d.motif(
            "ROOM_CAPACITY", f"Bloqué par TAILLE SALLES (Aucune salle > {c.effectif} places)."
        ),
    )


def _test_salle_requise(d: _Diagnostic, candidats: list[Candidat]) -> Resultat:
    c = d.cours
    if not d.options.constraint_required_room or not c.salles_requises_str:
        return candidats, None
    return _filtrer(
        candidats,
        lambda x: x[2].numero in c.salles_requises_str,
        lambda: d.motif(
            "CONSTRAINT_REQUIRED_ROOM",
            f"Bloqué par SALLE REQUISE (Salles demandées {c.salles_requises_str} incompatibles avec taille/dispo).",
        ),
    )


def _test_salle_pc(d: _Diagnostic, candidats: list[Candidat]) -> Resultat:
    c = d.cours
    if not d.options.constraint_room_too_small_pc or not c.ordinateurs_requis or est_jumele(c):
        return candidats, None
    return _filtrer(
        candidats,
        lambda x: x[2].ordinateurs >= c.effectif / 2,
        lambda: d.motif("CONSTRAINT_PC_ROOM", "Bloqué par SALLE INFORMATIQUE (Pas assez de PC)."),
    )


def _test_indispo_salles(d: _Diagnostic, candidats: list[Candidat]) -> Resultat:
    if not d.options.constraint_indispo_rooms:
        return candidats, None

    def salle_libre(x: Candidat) -> bool:
        return not any(
            ind.salle_numero == x[2].numero and d.touche(ind, x) for ind in d.indispos.salles
        )

    return _filtrer(
        candidats,
        salle_libre,
        lambda: d.motif(
            "INDISPO_ROOM",
            "Bloqué par INDISPO SALLES (Agenda salles complet sur les créneaux valides).",
        ),
    )


def _configurations_enseignants(c: Cours) -> list[list[Enseignant]]:
    """Les équipes possibles : les enseignants du cours, sinon chacun des enseignants possibles."""
    if c.enseignants:
        return [c.enseignants]
    if getattr(c, "enseignants_possibles", None):
        return [[e] for e in c.enseignants_possibles]
    return []


def _motif_indispo_enseignants(d: _Diagnostic, configs: list[list[Enseignant]]) -> Motif:
    tous_codes = {e.code for ens_config in configs for e in ens_config}
    details = [
        f"{ind.enseignant_code} ({ind.jour.value} {ind.creneau_debut}-{ind.creneau_fin})"
        for ind in d.indispos.enseignants
        if ind.enseignant_code in tous_codes
    ]
    details_str = ", ".join(details) if details else "Aucun créneau d'indisponibilité renseigné"
    return d.motif(
        "NOT_SCHEDULED",
        f"Bloqué par INDISPO ENSEIGNANT (Agenda prof complet ou incompatible). Enseignants indisponibles: {details_str}",
    )


def _test_indispo_enseignants(d: _Diagnostic, candidats: list[Candidat]) -> Resultat:
    if not d.options.constraint_indispo_teachers or getattr(d.cours, "is_autonomous", False):
        return candidats, None
    configs = _configurations_enseignants(d.cours)
    if not configs:
        return candidats, d.motif(
            "NO_TEACHER_AVAILABLE",
            "Bloqué par ABSENCE ENSEIGNANT (Aucun enseignant autorisé pour ce cours).",
        )
    codes_par_config = [[e.code for e in ens_config] for ens_config in configs]

    def une_equipe_libre(x: Candidat) -> bool:
        return any(
            not any(
                ind.enseignant_code in codes and d.touche(ind, x) for ind in d.indispos.enseignants
            )
            for codes in codes_par_config
        )

    restants = [x for x in candidats if une_equipe_libre(x)]
    return restants, (None if restants else _motif_indispo_enseignants(d, configs))


# Les contraintes sont retirées dans cet ordre : le premier test qui ne laisse aucun placement
# donne le motif.
_TESTS: tuple[Callable[[_Diagnostic, list[Candidat]], Resultat], ...] = (
    _test_samedi,
    _test_pause_dejeuner,
    _test_amphi,
    _test_taille_salle,
    _test_salle_requise,
    _test_salle_pc,
    _test_indispo_salles,
    _test_indispo_enseignants,
)


def diagnostiquer_cours(
    c: Cours,
    salles: list[Salle],
    indispos: Indisponibilites,
    options: Options,
    charges: dict[int, float] | None = None,
    pause_indices: set[int] = PAUSE_INDICES,
    pause_creneaux: int = 2,
) -> tuple[str, str]:
    """
    Détermine la raison précise pour laquelle un cours ne peut pas être placé.
    Renvoie un tuple (code, reason). `charges` : les heures demandées par enseignant (`charges_enseignants`),
    pour reconnaître un enseignant qui dépasse son plafond horaire.
    """
    duree_c = duree_en_creneaux(c.duree)
    if duree_c <= 0:
        return ("INVALID_DURATION", f"{c.id} ({c.nom_groupe}) : {MOTIF_DUREE_INVALIDE}")

    d = _Diagnostic(c, duree_c, indispos, options, pause_indices, pause_creneaux)
    candidats: list[Candidat] = [
        (id_j, start, s)
        for id_j in range(len(jours))
        for start in range(len(creneaux) - duree_c + 1)
        for s in salles
    ]
    for test in _TESTS:
        candidats, motif = test(d, candidats)
        if motif:
            return motif

    # Plafond horaire de l'enseignant
    motif_plafond = _plafond_depasse(c, charges, options)
    if candidats and motif_plafond:
        return ("TEACHER_HOURS_LIMIT", motif_plafond)

    if len(candidats) > 0:
        return d.motif(
            "GLOBAL_CONFLICT",
            "Conflit global (Le cours rentre théoriquement, mais est bloqué par les autres cours/groupes).",
        )
    return ("UNKNOWN_ERROR", f"{c.id} : Bloqué par une combinaison inconnue.")
