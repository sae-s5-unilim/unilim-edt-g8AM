"""
Cours en autonomie : certains enseignements (SAÉ, Portfolio) peuvent avoir lieu sans enseignant.
La case « Peut avoir lieu en autonomie » de l'enseignement l'autorise.

Pour un tel cours :
- sans enseignant indiqué, il est placé en autonomie ;
- avec un enseignant, celui-ci reste prioritaire ; le cours ne passe en autonomie que si
  l'enseignant ne peut pas le faire, par exemple parce qu'il a atteint ses heures de la semaine ou
  celles prévues pour cette ressource (les limites d'heures rendent alors sa présence impossible).

Une évaluation n'est jamais mise en autonomie : un cours ne peut pas être les deux à la fois.

Un TD en autonomie sans enseignant, qui vise un groupe d'au moins deux sous-groupes, peut aussi être
découpé en un TP par sous-groupe (`peut_etre_coupe_en_tp`) : les TP sont alors tous placés, ou le TD
reste entier (`orchestration.contraintes.un_placement_par_cours`).
"""

from __future__ import annotations

from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import TypeGroupe


def peut_etre_en_autonomie(cours: Cours) -> bool:
    """Le cours peut-il avoir lieu sans enseignant si besoin ?"""
    return cours.autonomie_possible and not cours.est_evaluation


def est_autonomie_de_secours(cours: Cours, enseignants: list[Enseignant]) -> bool:
    """
    Le cours est placé sans enseignant alors qu'il en avait un : c'est un repli, pénalisé pour que
    l'enseignant reste prioritaire.
    """
    return not enseignants and bool(cours.enseignants)


def peut_etre_coupe_en_tp(cours: Cours) -> bool:
    """
    Un TD en autonomie sans enseignant attribué, visant un groupe divisé en au moins deux
    sous-groupes, peut être scindé en un TP par sous-groupe pour améliorer la répartition.
    """
    if cours.type_cours != TypeCours.TD or cours.est_evaluation:
        return False
    if cours.enseignants:
        return False
    if not (cours.is_autonomous or peut_etre_en_autonomie(cours)):
        return False
    if cours.id_jour is not None or cours.heure_debut is not None:
        return False
    if len(cours.groupes) != 1:
        return False
    groupe = cours.groupes[0]
    return groupe.type == TypeGroupe.GROUPE and len(groupe.sous_groupes) >= 2


def creer_sous_cours_tp(cours: Cours) -> list[Cours]:
    """Crée un cours TP en autonomie pour chaque sous-groupe du groupe visé par `cours`."""
    groupe = cours.groupes[0]
    return [
        Cours(
            id=cours.id,
            matiere=cours.matiere,
            groupes=[sg],
            type_cours=TypeCours.TP,
            enseignants=[],
            duree=cours.duree,
            salles_requises=cours.salles_requises,
            ordinateurs_requis=cours.ordinateurs_requis,
            nb_salles=cours.nb_salles,
            is_autonomous=True,
            autonomie_possible=cours.autonomie_possible,
            est_evaluation=False,
        )
        for sg in groupe.sous_groupes
    ]
