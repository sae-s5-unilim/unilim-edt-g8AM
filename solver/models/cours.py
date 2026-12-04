from dataclasses import dataclass
from enum import Enum

from models.enseignant import Enseignant
from models.groupe import Groupe
from models.matiere import Matiere
from models.salle import Salle


class TypeCours(Enum):
    CM = "CM"
    TD = "TD"
    TP = "TP"
    SAE = "SAE"
    EXAMEN = "EXAMEN"


# TODO : AJOUTER LA POSSIBILITE DE PLUSIEURS ENSEIGNANTS ET DE PLUSIEURS SALLES PAR COURS
@dataclass
class Cours:
    id: int
    matiere: Matiere
    groupes: list[Groupe]
    type_cours: TypeCours
    enseignants: list[Enseignant]
    duree: float
    salles_requises: list[Salle] | None = None
    ordinateurs_requis: bool = False
    nb_salles: int = 1
    id_jour: int | None = None
    heure_debut: str | None = None
    is_autonomous: bool = False
    enseignants_possibles: list[Enseignant] | None = None
    heures_max_par_enseignant: dict[int, float] | None = None
    # L'enseignement autorise un cours sans enseignant (SAÉ, Portfolio) : voir planning.autonomie
    autonomie_possible: bool = False
    est_evaluation: bool = False
    # `duree` est la durée occupée (tiers temps compris, voir models.tiers_temps) ; `duree_saisie`
    # celle du cours, quand elle en diffère, pour compter les heures d'une ressource.
    duree_saisie: float | None = None

    @property
    def duree_comptee(self) -> float:
        """Heures du cours pour les heures prévues d'un enseignant sur une ressource."""
        return self.duree if self.duree_saisie is None else self.duree_saisie

    @property
    def a_choisir_enseignant(self) -> bool:
        """Vrai si le solveur doit choisir un enseignant pour ce cours."""
        return not self.is_autonomous and not self.enseignants and bool(self.enseignants_possibles)

    @property
    def code(self) -> str:
        """Code unique du cours"""
        return self.matiere.code

    @property
    def nom_matiere(self) -> str:
        """Nom de la matière"""
        return self.matiere.nom

    @property
    def nom_groupe(self) -> str:
        """Nom du groupe"""
        return ", ".join([g.nom for g in self.groupes])

    @property
    def effectif(self) -> int:
        """Effectif du groupe"""
        return sum([g.effectif for g in self.groupes])

    @property
    def type(self) -> str:
        """Type de cours"""
        return self.type_cours.value

    @property
    def nom_enseignants(self) -> list[str]:
        """Noms complets des enseignants"""
        return [enseignant.nom_complet() for enseignant in self.enseignants]

    @property
    def code_enseignants(self) -> list[str]:
        """Codes des enseignants"""
        return [enseignant.code for enseignant in self.enseignants]

    @property
    def salles_requises_str(self) -> list[str]:
        """Liste des numéros des salles requises"""
        return [salle.numero for salle in self.salles_requises] if self.salles_requises else []
