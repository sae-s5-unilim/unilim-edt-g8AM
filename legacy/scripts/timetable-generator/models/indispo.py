from dataclasses import dataclass
from models.jours import Jour

@dataclass
class IndisponibiliteEnseignant:
    id: int
    enseignant_code: str
    jour: Jour
    creneau_debut: str
    creneau_fin: str

@dataclass
class IndisponibiliteSalle:
    id: int
    salle_numero: str
    jour: Jour
    creneau_debut: str
    creneau_fin: str