from dataclasses import dataclass

from models.jours import Jour


@dataclass
class IndisponibiliteEnseignant:
    id: int
    enseignant_code: str
    jour: Jour
    creneau_debut: str
    creneau_fin: str
    nature: str = "STRICT"


@dataclass
class IndisponibiliteSalle:
    id: int
    salle_numero: str
    jour: Jour
    creneau_debut: str
    creneau_fin: str
    nature: str = "STRICT"


@dataclass
class PreferenceEnseignant:
    """Créneau horaire souhaité (favorisé sans être imposé) par un enseignant."""

    id: int
    enseignant_code: str
    jour: Jour
    creneau_debut: str
    creneau_fin: str
