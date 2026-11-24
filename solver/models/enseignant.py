from dataclasses import dataclass
from typing import Optional

# Limites d'un enseignant sans catégorie de personnel (en minutes pour les durées).
PLAFOND_SEMAINE_PAR_DEFAUT = 35 * 60
PLAFOND_JOUR_PAR_DEFAUT = 7 * 60
MAX_CONSECUTIFS_PAR_DEFAUT = 3


@dataclass(unsafe_hash=True)
class Enseignant:
    """
    Un enseignant et les limites de sa catégorie de personnel (table `teacher_categories`, réglée
    dans les Configurations) : heures par semaine et par jour, cours d'affilée, et regroupement de
    ses cours sur peu de jours.
    """

    id: int
    code: str
    nom: str
    prenom: str
    categorie: Optional[str] = None
    plafond_semaine: int = PLAFOND_SEMAINE_PAR_DEFAUT
    plafond_jour: int = PLAFOND_JOUR_PAR_DEFAUT
    max_consecutifs: int = MAX_CONSECUTIFS_PAR_DEFAUT
    regrouper_jours: bool = False
    # Souhaite rester dans la même salle entre deux cours (préférence « Même salle pour un enseignant »)
    veut_meme_salle: bool = False

    def nom_complet(self) -> str:
        """Retourne le nom complet de l'enseignant : Prénom Nom"""
        return f"{self.prenom} {self.nom}"

    @property
    def vient_de_l_exterieur(self) -> bool:
        """
        Personne qui vient spécialement pour ses cours (un vacataire, par exemple) : sa catégorie
        demande de regrouper ses cours, et ses trous comme ses jours de présence coûtent plus cher.
        """
        return self.regrouper_jours

    @property
    def libelle_categorie(self) -> str:
        """Catégorie telle qu'on l'écrit dans un motif : « enseignant-chercheur », « sans catégorie »."""
        return self.categorie.lower() if self.categorie else "sans catégorie"
