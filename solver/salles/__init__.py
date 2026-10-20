"""Contraintes propres aux salles (jumelage, optimisation, stabilité enseignant)."""

from salles.jumelage import CODE_JUMELAGE, contraindre_jumelage, est_jumele, nb_salles_demandees
from salles.optimisation import (
    CAPACITE_SEUIL_AMPHI,
    POIDS_PREFERENCE_NON_AMPHI,
    est_promotion_complete,
    est_un_amphi,
    salle_autorisee_pour_cours,
    surplus_capacite_jumelage,
    surplus_capacite_salle,
)
from salles.stabilite_enseignant import (
    POIDS_CHANGEMENT_SALLE_ENSEIGNANT,
    ajouter_penalites_stabilite_enseignant,
    analyser_changements_salles_enseignants,
    est_stabilite_active,
)
from salles.stabilite_groupe import (
    POIDS_CHANGEMENT_SALLE_GROUPE,
    ajouter_penalites_stabilite_groupe,
    analyser_changements_salles_groupes,
    est_stabilite_groupe_active,
)

__all__ = [
    "CAPACITE_SEUIL_AMPHI",
    "CODE_JUMELAGE",
    "POIDS_CHANGEMENT_SALLE_ENSEIGNANT",
    "POIDS_CHANGEMENT_SALLE_GROUPE",
    "POIDS_PREFERENCE_NON_AMPHI",
    "ajouter_penalites_stabilite_enseignant",
    "ajouter_penalites_stabilite_groupe",
    "analyser_changements_salles_enseignants",
    "analyser_changements_salles_groupes",
    "contraindre_jumelage",
    "est_jumele",
    "est_promotion_complete",
    "est_stabilite_active",
    "est_stabilite_groupe_active",
    "est_un_amphi",
    "nb_salles_demandees",
    "salle_autorisee_pour_cours",
    "surplus_capacite_jumelage",
    "surplus_capacite_salle",
]
