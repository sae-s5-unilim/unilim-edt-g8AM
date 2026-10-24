from dataclasses import dataclass
from enum import Enum
from typing import Dict, List, Optional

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
    groupes: List[Groupe]
    type_cours: TypeCours
    enseignants: List[Enseignant]
    duree: float
    salles_requises: Optional[List[Salle]] = None
    ordinateurs_requis: bool = False
    nb_salles: int = 1
    id_jour: Optional[int] = None
    heure_debut: Optional[str] = None
    is_autonomous: bool = False
    enseignants_possibles: Optional[List[Enseignant]] = None
    heures_max_par_enseignant: Optional[Dict[int, float]] = None
    # L'enseignement autorise un cours sans enseignant (SAÉ, Portfolio) : voir planning.autonomie
    autonomie_possible: bool = False
    est_evaluation: bool = False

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
    def nom_enseignants(self) -> List[str]:
        """Noms complets des enseignants"""
        return [enseignant.nom_complet() for enseignant in self.enseignants]

    @property
    def code_enseignants(self) -> List[str]:
        """Codes des enseignants"""
        return [enseignant.code for enseignant in self.enseignants]

    @property
    def salles_requises_str(self) -> List[str]:
        """Liste des numéros des salles requises"""
        return [salle.numero for salle in self.salles_requises] if self.salles_requises else []