from dataclasses import dataclass

@dataclass(unsafe_hash=True)
class Enseignant:
    id: int
    code: str
    nom: str
    prenom: str
    status: str = "OTHER"

    def nom_complet(self) -> str:
        """Retourne le nom complet de l'enseignant : Prénom Nom"""
        return f"{self.prenom} {self.nom}"