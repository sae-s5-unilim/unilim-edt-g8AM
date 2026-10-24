"""
Cours en autonomie : certains enseignements (SAÉ, Portfolio) peuvent avoir lieu sans enseignant.
La case « Peut avoir lieu en autonomie » de l'enseignement l'autorise.

Pour un tel cours :
- sans enseignant indiqué, il est placé en autonomie ;
- avec un enseignant, celui-ci reste prioritaire ; le cours ne passe en autonomie que si
  l'enseignant ne peut pas le faire, par exemple parce qu'il a atteint ses heures de la semaine ou
  celles prévues pour cette ressource (les limites d'heures rendent alors sa présence impossible).

Une évaluation n'est jamais mise en autonomie : un cours ne peut pas être les deux à la fois.
"""

from __future__ import annotations

from typing import List

from models.cours import Cours
from models.enseignant import Enseignant


def peut_etre_en_autonomie(cours: Cours) -> bool:
    """Le cours peut-il avoir lieu sans enseignant si besoin ?"""
    return cours.autonomie_possible and not cours.est_evaluation


def est_autonomie_de_secours(cours: Cours, enseignants: List[Enseignant]) -> bool:
    """
    Le cours est placé sans enseignant alors qu'il en avait un : c'est un repli, pénalisé pour que
    l'enseignant reste prioritaire.
    """
    return not enseignants and bool(cours.enseignants)
