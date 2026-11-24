from dataclasses import dataclass

@dataclass(unsafe_hash=True)
class Enseignant:
    id: int
    code: str
    nom: str
    prenom: str
    status: str = "OTHER"
    # Souhaite rester dans la même salle entre deux cours (préférence « Même salle pour un enseignant »)
    veut_meme_salle: bool = False

    def nom_complet(self) -> str:
        """Retourne le nom complet de l'enseignant : Prénom Nom"""
        return f"{self.prenom} {self.nom}"

    @property
    def est_vacataire(self) -> bool:
        """Intervenant extérieur, payé à l'heure (par opposition aux statuts permanents)."""
        return self.status == "CONTRACTOR"