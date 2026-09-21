from __future__ import annotations
from dataclasses import dataclass, field
from typing import List, Optional

class TypeGroupe:
    PROMOTION = "PROMOTION"
    GROUPE = "GROUPE"
    SOUS_GROUPE = "SOUS_GROUPE"

@dataclass
class Groupe:
    id: int
    nom: str
    effectif: int
    sous_groupes: List["Groupe"] = field(default_factory=list) # type: ignore
    type: str = TypeGroupe.GROUPE
    promotion_id: Optional[int] = None
    group_id: Optional[int] = None
    
    def get_all_sous_groupes(self) -> List["Groupe"]:
        """
        Retourne récursivement tous les sous-groupes (incluant les sous-groupes des sous-groupes).
        """
        tous_sous_groupes: List["Groupe"] = []
        for sous_groupe in self.sous_groupes:
            tous_sous_groupes.append(sous_groupe)
            tous_sous_groupes.extend(sous_groupe.get_all_sous_groupes())
        return tous_sous_groupes