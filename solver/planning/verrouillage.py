"""
Cours verrouillés : un cours posé dans la grille que l'utilisateur a figé.

La génération ne le déplace pas, ne change ni sa durée, ni ses salles, ni ses enseignants, et
ne l'efface pas, même quand elle repart de zéro. Il occupe sa place comme un cours déjà placé :
son enseignant, son public et ses salles sont pris sur toute sa durée.

Le verrou est un choix humain : le solveur ne le remet pas en cause, même si le cours enfreint
une règle (indisponibilité apparue depuis, autre cours figé au même moment).
"""

from __future__ import annotations


def reste_en_place(est_pose: bool, est_verrouille: bool, conserver_les_cours_places: bool) -> bool:
    """
    Un cours garde-t-il sa place pendant la génération ?

    - un cours en attente (sans jour ni heure) n'a pas de place à garder ;
    - un cours verrouillé garde toujours la sienne ;
    - les autres la gardent seulement quand la génération complète l'existant.
    """
    return est_pose and (est_verrouille or conserver_les_cours_places)
