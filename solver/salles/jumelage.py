"""
Jumelage de salles : un cours qui demande N salles (`Cours.nb_salles` > 1) les obtient toutes
sur le même créneau, ou n'est pas placé et le motif est remonté (code ROOM_PAIRING).

Le jumelage sert seulement à loger un public trop nombreux pour une seule salle (un grand
groupe réparti sur deux salles voisines). La règle de capacité porte donc sur les N salles
réunies, et non sur chacune :

- exactement N salles distinctes, toutes libres sur toute la durée du cours ;
- somme de leurs places >= effectif du public (si « salle trop petite » est active) ;
- somme de leurs postes >= effectif / 2 (si « salle informatique » est active et que le cours
  demande des ordinateurs) — même seuil que pour une salle seule.

Modélisation CP-SAT, pour un créneau (jour, heure de début) possible :

    depart          booléen : le cours commence à ce créneau
    salle_r         booléen par salle libre : la salle r est prise pour ce départ

    somme(salle_r)              == N * depart
    somme(places_r * salle_r)   >= effectif * depart
    somme(2 * postes_r * salle_r) >= effectif * depart   (si ordinateurs requis)

`depart` porte l'enseignant, le public et les préférences ; chaque `salle_r` porte
l'occupation de sa salle. Si `depart` vaut 0, toutes les salles valent 0.

Un cours à une seule salle ne passe jamais par ici : son modèle n'a pas changé.
"""

from __future__ import annotations

from typing import Iterable, List, Optional, Sequence, Tuple

from ortools.sat.python import cp_model

from models.cours import Cours
from models.salle import Salle

CODE_JUMELAGE = "ROOM_PAIRING"

SalleChoisie = Tuple[Salle, cp_model.IntVar]


def nb_salles_demandees(cours: Cours) -> int:
    """Nombre de salles voulu ; une valeur absente, nulle ou négative vaut une salle."""
    try:
        return max(1, int(cours.nb_salles or 1))
    except (TypeError, ValueError):
        return 1


def est_jumele(cours: Cours) -> bool:
    return nb_salles_demandees(cours) > 1


def salles_eligibles(cours: Cours, salles: Sequence[Salle], salle_requise_active: bool) -> List[Salle]:
    """
    Salles où le cours peut avoir lieu, avant toute question de capacité.

    Si l'enseignement impose des salles (« salle requise »), on choisit les N salles parmi
    elles ; sinon parmi toutes.
    """
    requises = set(cours.salles_requises_str)
    if salle_requise_active and requises:
        return [salle for salle in salles if salle.numero in requises]
    return list(salles)


def _somme_des_meilleures(valeurs: Iterable[int], n: int) -> int:
    return sum(sorted(valeurs, reverse=True)[:n])


def _capacite(salle: Salle, pour_examen: bool) -> int:
    return salle.capacite_examen if pour_examen else salle.capacite


def _assez_de_place(
    cours: Cours,
    salles: Sequence[Salle],
    capacite_active: bool,
    pc_active: bool,
    n: Optional[int] = None,
    pour_examen: bool = False,
) -> bool:
    """Les N meilleures salles de la liste suffisent-elles au public ?"""
    n = n or nb_salles_demandees(cours)
    if len(salles) < n:
        return False
    if (
        capacite_active
        and _somme_des_meilleures((_capacite(s, pour_examen) for s in salles), n) < cours.effectif
    ):
        return False
    if (
        pc_active
        and cours.ordinateurs_requis
        and 2 * _somme_des_meilleures((s.ordinateurs for s in salles), n) < cours.effectif
    ):
        return False
    return True


def motif_jumelage_impossible(
    cours: Cours, eligibles: Sequence[Salle], capacite_active: bool, pc_active: bool
) -> Optional[str]:
    """
    Motif lisible si le jumelage est impossible quel que soit le créneau, sinon None.

    Vérifié avant de construire le modèle : un cours sans aucune variable n'est pas contraint
    par CP-SAT, il serait juste « non placé » sans explication.
    """
    n = nb_salles_demandees(cours)
    if len(eligibles) < n:
        return (
            f"Jumelage impossible : {n} salles demandées, "
            f"{len(eligibles)} salle(s) possible(s) pour ce cours."
        )
    if capacite_active:
        places = _somme_des_meilleures((s.capacite for s in eligibles), n)
        if places < cours.effectif:
            return (
                f"Jumelage impossible : {cours.effectif} étudiants, mais les {n} plus grandes "
                f"salles possibles ne totalisent que {places} places."
            )
    if pc_active and cours.ordinateurs_requis:
        postes = _somme_des_meilleures((s.ordinateurs for s in eligibles), n)
        if 2 * postes < cours.effectif:
            return (
                f"Jumelage impossible : {cours.effectif} étudiants, mais les {n} salles les mieux "
                f"équipées ne totalisent que {postes} postes (il en faut au moins la moitié)."
            )
    return None


def motif_aucun_creneau_commun(cours: Cours) -> str:
    return (
        f"Jumelage impossible : aucun créneau où {nb_salles_demandees(cours)} salles assez "
        "grandes sont libres en même temps (indisponibilités des salles)."
    )


def creneau_jumelable(
    cours: Cours,
    salles_libres: Sequence[Salle],
    capacite_active: bool,
    pc_active: bool,
    n: Optional[int] = None,
    pour_examen: bool = False,
) -> bool:
    """Ce créneau laisse-t-il assez de salles libres, et assez grandes, pour le cours ?"""
    return _assez_de_place(cours, salles_libres, capacite_active, pc_active, n, pour_examen)


def contraindre_jumelage(
    model: cp_model.CpModel,
    depart: cp_model.IntVar,
    salles_choisies: Sequence[SalleChoisie],
    cours: Cours,
    capacite_active: bool,
    pc_active: bool,
    n: Optional[int] = None,
    pour_examen: bool = False,
) -> None:
    """
    Pose les contraintes d'un départ possible : N salles, assez de places, assez de postes.
    `n` et `pour_examen` servent à répartir une évaluation sur plusieurs salles (#272) : un nombre
    de salles imposé par le solveur, et des places comptées en capacité examen.
    """
    n = n or nb_salles_demandees(cours)
    variables = [var for _, var in salles_choisies]
    model.Add(sum(variables) == n * depart)
    if capacite_active:
        model.Add(
            sum(_capacite(s, pour_examen) * var for s, var in salles_choisies)
            >= cours.effectif * depart
        )
    if pc_active and cours.ordinateurs_requis:
        model.Add(sum(2 * s.ordinateurs * var for s, var in salles_choisies) >= cours.effectif * depart)
