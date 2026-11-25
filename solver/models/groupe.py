from __future__ import annotations

from dataclasses import dataclass, field


class TypeGroupe:
    PROMOTION = "PROMOTION"
    GROUPE = "GROUPE"
    SOUS_GROUPE = "SOUS_GROUPE"


@dataclass
class Groupe:
    id: int
    nom: str
    effectif: int
    sous_groupes: list[Groupe] = field(default_factory=list)  # type: ignore
    type: str = TypeGroupe.GROUPE
    promotion_id: int | None = None
    group_id: int | None = None

    def get_all_sous_groupes(self) -> list[Groupe]:
        """
        Retourne récursivement tous les sous-groupes (incluant les sous-groupes des sous-groupes).
        """
        tous_sous_groupes: list[Groupe] = []
        for sous_groupe in self.sous_groupes:
            tous_sous_groupes.append(sous_groupe)
            tous_sous_groupes.extend(sous_groupe.get_all_sous_groupes())
        return tous_sous_groupes
