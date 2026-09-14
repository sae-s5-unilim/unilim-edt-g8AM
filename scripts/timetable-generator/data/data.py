from typing import List, Optional
from data.api import (
    fetch_groups, fetch_rooms, fetch_teachers, fetch_teachings, fetch_time_slots,
    fetch_teacher_availabilities
)
from models.enseignant import Enseignant
from models.groupe import Groupe
from models.indispo import IndisponibiliteEnseignant, IndisponibiliteSalle
from models.matiere import Matiere
from models.salle import Salle

# salles: List[Salle] = [
#     Salle(1, "R46", 60, 0, 60),
#     Salle(2, "R50", 30, 15, 30),
#     Salle(3, "R51", 16, 16, 16),
#     Salle(4, "R52", 30, 0, 30),
#     Salle(5, "103", 30, 14, 30),
#     Salle(6, "104", 16, 16, 16),
#     Salle(7, "105", 14, 14, 14),
#     Salle(8, "108", 8, 8, 8),
#     Salle(9, "109", 8, 8, 8),
#     Salle(10, "111", 16, 14, 14),
#     Salle(11, "112", 16, 14, 14),
#     Salle(12, "205", 36, 16, 36),
#     Salle(13, "206", 14, 14, 14),
#     Salle(14, "208", 30, 0, 30),
#     Salle(15, "209", 30, 0, 30),
#     Salle(16, "AmpA", 163, 0, 163),
#     Salle(17, "AmpB", 156, 0, 156),
#     Salle(18, "AC", 120, 0, 120),
# ]
salles: List[Salle] = []

def get_salle(id: int) -> Salle:
    """
    Retourne une salle à partir de son ID.
    
    Args:
        id: L'ID de la salle à rechercher
        
    Returns:
        La salle correspondante
        
    Raises:
        ValueError: Si aucune salle n'est trouvée avec cet ID
    """
    for salle in salles:
        if salle.id == id:
            return salle
    raise ValueError(f"Aucune salle trouvée avec l'ID: {id}")

# matieres = [
#     Matiere(1, "CONF", "Conférence"),
#     Matiere(2, "PORTFOLIO", "Démarche portfolio"),
#     # Premier semestre (apogee codes)
#     Matiere(3, "TIN01A1M", "Initiation au développement"),
#     Matiere(4, "TIN01A2M", "Développement d’interfaces web"),
#     Matiere(5, "TIN01A3M", "Introduction à l’architecture des ordinateurs"),
#     Matiere(6, "TIN01A4M", "Introduction aux systèmes d’exploitation et à leur fonctionnement"),
#     Matiere(7, "TIN01A5M", "Introduction aux bases de données et SQL"),
#     Matiere(8, "TIN01A6M", "Mathématiques discrètes"),
#     Matiere(9, "TIN01A7M", "Outils mathématiques fondamentaux"),
#     Matiere(10, "TIN01A8M", "Introduction à la gestion des organisations"),
#     Matiere(11, "TIN01A9M", "Introduction à l’économie durable et numérique"),
#     Matiere(12, "TIN01AAM", "Anglais"),
#     Matiere(13, "TIN01ABM", "Bases de la communication"),
#     Matiere(14, "TIN01ACM", "Projet professionnel et personnel"),
#     Matiere(15, "TIN01A1S", "Implémentation d’un besoin client"),
#     Matiere(16, "TIN01A2S", "Comparaison d’approches algorithmiques"),
#     Matiere(17, "TIN01A3S", "Installation d’un poste pour le développement"),
#     Matiere(18, "TIN01A4S", "Création d’une base de données"),
#     Matiere(19, "TIN01A5S", "Recueil de besoins"),
#     Matiere(20, "TIN01A6S", "Découverte de l’environnement économique et écologique"),
#     # Deuxième semestre (apogee codes)
#     Matiere(21, "TIN02A1M", "Développement orienté objets"),
#     Matiere(22, "TIN02A2M", "Développement d’applications avec IHM"),
#     Matiere(23, "TIN02A3M", "Qualité de développement"),
#     Matiere(24, "TIN02A4M", "Communication et fonctionnement bas niveau"),
#     Matiere(25, "TIN02A5M", "Introduction aux services réseaux"),
#     Matiere(26, "TIN02A6M", "Exploitation d’une base de données"),
#     Matiere(27, "TIN02A7M", "Graphes"),
#     Matiere(28, "TIN02A8M", "Outils numériques pour les statistiques descriptives"),
#     Matiere(29, "TIN02A9M", "Méthodes numériques"),
#     Matiere(30, "TIN02AAM", "Introduction à la gestion des systèmes d’information"),
#     Matiere(31, "TIN02ABM", "Introduction au droit"),
#     Matiere(32, "TIN02ACM", "Anglais"),
#     Matiere(33, "TIN02ADM", "Communication technique"),
#     Matiere(34, "TIN02AEM", "Projet professionnel et personnel"),
#     Matiere(35, "TIN02A1S", "Développement d’une application"),
#     Matiere(36, "TIN02A2S", "Exploration algorithmique d’un problème"),
#     Matiere(37, "TIN02A3S", "Installation de services réseau"),
#     Matiere(38, "TIN02A4S", "Exploitation d’une base de données"),
#     Matiere(39, "TIN02A5S", "Gestion d’un projet"),
#     Matiere(40, "TIN02A6S", "Organisation d’un travail d’équipe"),
#     # Troisième semestre (apogee codes)
#     Matiere(41, "TIN13A1M", "Développement web"),
#     Matiere(42, "TIN13A2M", "Développement efficace"),
#     Matiere(43, "TIN13A3M", "Analyse"),
#     Matiere(44, "TIN13A4M", "Qualité de développement"),
#     Matiere(45, "TIN13A5M", "Programmation système"),
#     Matiere(46, "TIN13A6M", "Architecture des réseaux"),  
#     Matiere(47, "TIN13A7M", "SQL dans un langage de programmation"),
#     Matiere(48, "TIN13A8M", "Probabilités"),
#     Matiere(49, "TIN13A9M", "Cryptographie et sécurité"),
#     Matiere(50, "TIN13AAM", "Management des systèmes d’information"),
#     Matiere(51, "TIN13ABM", "Droit des contrats et du numérique"),
#     Matiere(52, "TIN13ACM", "Anglais"),
#     Matiere(53, "TIN13ADM", "Communication professionnelle"),
#     Matiere(54, "TIN13AEM", "Projet personnel et professionnel"),
#     Matiere(55, "TIN13A1S", "Développement d’une application"),
#     Matiere(56, "TIN13A1S", "Réseau"),
#     Matiere(57, "S3Stage", "Stage"),
#     # Quatrième semestre (apogee codes)
#     Matiere(58, "TIN14A1M", "Architecture logicielle"),
#     Matiere(59, "TIN14A2M", "Qualité de développement"),
#     Matiere(60, "TIN14A3M", "Qualité et au-delà du relationnel"),
#     Matiere(61, "TIN14A4M", "Méthodes d’optimisation"),
#     Matiere(62, "TIN14A5M", "Anglais"),
#     Matiere(63, "TIN14A6M", "Communication interne"),
#     Matiere(64, "TIN14A7M", "Projet personnel et professionnel"),
#     Matiere(65, "TIN14A8M", "Virtualisation"),
#     Matiere(66, "TIN14A9M", "Management avancé des systèmes d’information"),
#     Matiere(67, "TIN14AAM", "Complément web"),
#     Matiere(68, "TIN14ABM", "Développement pour applications mobiles"),
#     Matiere(69, "TIN14ACM", "Automates et Langages"),
#     Matiere(70, "TIN14A1S", "Développement d’une application complexe"),
#     # Cinquième semestre (apogee codes)
#     Matiere(71, "TIN15A1M", "Initiation au management d’une équipe de projet informatique"),
#     Matiere(72, "TIN15A2M", "Projet personnel et professionnel"),
#     Matiere(73, "TIN15A3M", "Politique de communication"),
#     Matiere(74, "TIN15A4M", "Qualité algorithmique"),
#     Matiere(75, "TIN15A5M", "Programmation avancée"),
#     Matiere(76, "TIN15A6M", "Sensibilisation à la programmation multimédia"),
#     Matiere(77, "TIN15A7M", "Automatisation de la chaîne de production"),
#     Matiere(78, "TIN15A8M", "Qualité de développement"),
#     Matiere(79, "TIN15A9M", "Virtualisation avancée"),
#     Matiere(80, "TIN15AAM", "Nouveaux paradigmes de base de données"),
#     Matiere(81, "TIN15ABM", "Méthodes d’optimisation pour l’aide à la décision"),
#     Matiere(82, "TIN15ACM", "Modélisations mathématiques"),
#     Matiere(83, "TIN15ADM", "Économie durable et numérique"),
#     Matiere(84, "TIN15AEM", "Anglais"),
#     Matiere(85, "TIN15A1S", "Développement avancé"),
#     # Sixième semestre (apogee codes)
#     Matiere(86, "TIN16A1M", "Initiation à l’entrepreneuriat"),
#     Matiere(87, "TIN16A2M", "Droit du numérique et de la propriété intellectuelle"),
#     Matiere(88, "TIN16A3M", "Communication : organisation et diffusion de l’information"),
#     Matiere(89, "TIN16A4M", "Projet personnel et professionnel"),
#     Matiere(90, "TIN16A5M", "Développement avancé"),
#     Matiere(91, "TIN16A6M", "Maintenance applicative"),
#     Matiere(92, "TIN16A6M", "Évolution d’une application existante"),
# ]

matieres: List[Matiere] = []

def get_matiere(id: int) -> Matiere:
    """
    Retourne une matière à partir de son ID.
    
    Args:
        id: L'ID de la matière à rechercher
    Returns:
        La matière correspondante
    Raises:
        ValueError: Si aucune matière n'est trouvée avec cet ID
    """
    for matiere in matieres:
        if matiere.id == id:
            return matiere
    raise ValueError(f"Aucune matière trouvée avec l'ID: {id}")

# Définition des groupes avec hiérarchie (sous-groupes)
# Structure: Promotion -> Groupes -> Sous-groupes
# g1a = Groupe(1, "G1A", 12, [], TypeGroupe.SOUS_GROUPE)
# g1b = Groupe(2, "G1B", 13, [], TypeGroupe.SOUS_GROUPE)
# g2a = Groupe(3, "G2A", 12, [], TypeGroupe.SOUS_GROUPE)
# g2b = Groupe(4, "G2B", 12, [], TypeGroupe.SOUS_GROUPE)
# g3a = Groupe(5, "G3A", 12, [], TypeGroupe.SOUS_GROUPE)
# g3b = Groupe(6, "G3B", 12, [], TypeGroupe.SOUS_GROUPE)
# g4a = Groupe(7, "G4A", 12, [], TypeGroupe.SOUS_GROUPE)
# g4b = Groupe(8, "G4B", 15, [], TypeGroupe.SOUS_GROUPE)
# g5a = Groupe(9, "G5A", 14, [], TypeGroupe.SOUS_GROUPE)
# g5b = Groupe(10, "G5B", 14, [], TypeGroupe.SOUS_GROUPE)
# g7a = Groupe(11, "G7A", 14, [], TypeGroupe.SOUS_GROUPE)
# g7b = Groupe(12, "G7B", 12, [], TypeGroupe.SOUS_GROUPE)
# g8a = Groupe(13, "G8A", 16, [], TypeGroupe.SOUS_GROUPE)

# # Groupes avec leurs sous-groupes
# g1 = Groupe(17, "G1", 25, [g1a, g1b], TypeGroupe.GROUPE)
# g2 = Groupe(18, "G2", 24, [g2a, g2b], TypeGroupe.GROUPE)
# g3 = Groupe(19, "G3", 24, [g3a, g3b], TypeGroupe.GROUPE)
# g4 = Groupe(20, "G4", 27, [g4a, g4b], TypeGroupe.GROUPE)
# g5 = Groupe(21, "G5", 28, [g5a, g5b], TypeGroupe.GROUPE)
# g7 = Groupe(22, "G7", 26, [g7a, g7b], TypeGroupe.GROUPE)
# g8 = Groupe(23, "G8", 16, [g8a], TypeGroupe.GROUPE)

# # Promotions avec leurs groupes
# but1 = Groupe(14, "BUT1", 73, [g1, g2, g3], TypeGroupe.PROMOTION)
# but2 = Groupe(15, "BUT2", 55, [g4, g5], TypeGroupe.PROMOTION)
# but3 = Groupe(16, "BUT3", 42, [g7, g8], TypeGroupe.PROMOTION)

# Liste globale de tous les groupes (pour compatibilité avec le code existant)
# groupes: List[Groupe] = [
#     g1a, g1b, g2a, g2b, g3a, g3b, g4a, g4b, g5a, g5b, g7a, g7b, g8a,
#     but1, but2, but3, g1, g2, g3, g4, g5, g7, g8
# ]
groupes: List[Groupe] = []

def get_groupe(id: int, type_groupe: Optional[str] = None) -> Groupe:
    """
    Retourne un groupe à partir de son ID et optionnellement son type.
    
    Args:
        id: L'ID du groupe à rechercher
        type_groupe: Le type du groupe (PROMOTION, GROUPE, SOUS_GROUPE). Optionnel.
        
    Returns:
        Le groupe correspondant
        
    Raises:
        ValueError: Si aucun groupe n'est trouvé avec cet ID (et type si spécifié)
    """
    for groupe in groupes:
        if groupe.id == id:
            if type_groupe is None or groupe.type == type_groupe:
                return groupe
    
    if type_groupe:
        raise ValueError(f"Aucun groupe trouvé avec l'ID: {id} et le type: {type_groupe}")
    else:
        raise ValueError(f"Aucun groupe trouvé avec l'ID: {id}")

# enseignants = [
#     Enseignant(1, "TM", "Monedière", "Thierry"),
#     Enseignant(2, "LD", "Dubreuil", "Laurent"),
#     Enseignant(3, "NM", "Merillou", "Nicolas"),
#     Enseignant(4, "SM", "Merillou", "Stéphane"),
#     Enseignant(5, "CO", "Onete", "Cristina"),
#     Enseignant(6, "AP", "Anais", "Poursat"),
#     Enseignant(7, "IB", "Blasquez", "Isabelle"),
#     Enseignant(8, "TB", "Berthier", "Thierry"),
#     Enseignant(9, "VB", "Bauland", "Véronique"),
#     Enseignant(10, "DM", "Mingo", "David"),
#     Enseignant(11, "CB", "Bombeaux", "Claire"),
#     Enseignant(12, "AT", "Théron", "Albert"),
#     Enseignant(13, "AB", "Berjon", "Anne"),
#     Enseignant(14, "MP", "Pichon", "M."),
#     Enseignant(15, "PK", "K", "P"),
#     Enseignant(16, "JL", "Lairesse", "J."),
#     Enseignant(17, "GS", "Simonne", "G."),
#     Enseignant(18, "FLE", "E", "F. L"),
#     Enseignant(19, "JDE", "E", "J. D"),
#     Enseignant(20, "JP", "P", "J"),
#     Enseignant(21, "AL", "L", "A"),
#     Enseignant(22, "GC", "Anais", "Poursat"),
#     Enseignant(23, "KD", "Anais", "Poursat"),
#     Enseignant(24, "DP", "Anais", "Poursat"),
#     Enseignant(25, "DD", "Anais", "Poursat"),
#     Enseignant(26, "CE", "Anais", "Poursat"),
#     Enseignant(27, "CP", "Anais", "Poursat"),
#     Enseignant(28, "GH", "Anais", "Poursat"),
#     Enseignant(29, "JF", "Anais", "Poursat"),
#     Enseignant(30, "JPN", "Anais", "Poursat"),
# ]
enseignants: List[Enseignant] = []


def load_data(force: bool = False):
    """Charge toutes les données de base depuis l'API (salles, matières, groupes, enseignants)."""
    global salles, matieres, groupes, enseignants
    if not force and salles and matieres and groupes and enseignants:
        return
    salles = fetch_rooms()
    matieres = fetch_teachings()
    groupes = fetch_groups()
    enseignants = fetch_teachers()
    print(f"Données chargées : {len(salles)} salles, {len(matieres)} matières, {len(groupes)} groupes, {len(enseignants)} enseignants")

def get_enseignant(id: int) -> Enseignant:
    """
    Retourne un enseignant à partir de son ID.
    
    Args:
        id: L'ID de l'enseignant à rechercher
        
    Returns:
        L'enseignant correspondant
        
    Raises:
        ValueError: Si aucun enseignant n'est trouvé avec cet ID
    """
    for enseignant in enseignants:
        if enseignant.id == id:
            return enseignant
    raise ValueError(f"Aucun enseignant trouvé avec l'ID: {id}")

# cours : List[Cours] = [
    # 1ère année (R1.xx)
    # Cours(get_matiere("R1.01"), [get_groupe(1), get_groupe(2), get_groupe(3), get_groupe(4), get_groupe(5), get_groupe(6)], TypeCours.CM, [get_enseignant(2)], 3, None, False),
    # Cours(get_matiere("R1.02"), [get_groupe(1), get_groupe(2)], TypeCours.TD, [get_enseignant(10)], 4, None, False),
    # Cours(get_matiere("R1.03"), [get_groupe(1)], TypeCours.TP, [get_enseignant(10)], 2, None, True),
    # Cours(get_matiere("R1.04"), [get_groupe(4)], TypeCours.TP, [get_enseignant(10)], 2, None, True),
    # Cours(get_matiere("R1.05"), [get_groupe(5), get_groupe(6)], TypeCours.TD, [get_enseignant(8)], 4, None, False),
    # Cours(get_matiere("R1.06"), [get_groupe(5)], TypeCours.TP, [get_enseignant(8)], 3, [get_salle(4)], False),
    # Cours(get_matiere("R1.07"), [get_groupe(1), get_groupe(2), get_groupe(3), get_groupe(4), get_groupe(5), get_groupe(6)], TypeCours.CM, [get_enseignant(11)], 2, None, False),
    # # 2ème année (R2.xx)
    # Cours(get_matiere("R3.01"), [get_groupe(7), get_groupe(8), get_groupe(9), get_groupe(10)], TypeCours.CM, [get_enseignant(4), get_enseignant(11)], 3, None, False),
    # Cours(get_matiere("R3.02"), [get_groupe(7), get_groupe(8)], TypeCours.TD, [get_enseignant(4)], 4, None, True),
    # Cours(get_matiere("R3.03"), [get_groupe(7)], TypeCours.TP, [get_enseignant(4)], 3, None, True),
    # Cours(get_matiere("R3.04"), [get_groupe(9), get_groupe(10)], TypeCours.TD, [get_enseignant(11)], 4, None, False),
    # Cours(get_matiere("R3.05"), [get_groupe(10)], TypeCours.TP, [get_enseignant(11)], 2, None, True),
    # Cours(get_matiere("R3.06"), [get_groupe(7), get_groupe(8), get_groupe(9), get_groupe(10)], TypeCours.CM, [get_enseignant(8)], 2, None, False),
    # # 3ème année (R3.xx)
    # Cours(get_matiere("R5.01"), [get_groupe(11), get_groupe(12), get_groupe(13)], TypeCours.CM, [get_enseignant(10)], 4, None, False),
    # Cours(get_matiere("R5.02"), [get_groupe(11), get_groupe(12)], TypeCours.TD, [get_enseignant(10)], 4, None, True),
    # Cours(get_matiere(73), [get_groupe(11)], TypeCours.TP, [get_enseignant(10)], 3, None, True),
    # Cours(get_matiere("R5A.04"), [get_groupe(13)], TypeCours.TD, [get_enseignant(11)], 4, None, False),
    # Cours(get_matiere("R5A.05"), [get_groupe(13)], TypeCours.TP, [get_enseignant(11)], 2, None, False),
    # Cours(get_matiere(76), [get_groupe(11), get_groupe(12), get_groupe(13)], TypeCours.CM, [get_enseignant(8)], 3, None, False),
# ]

# Exemple de contraintes pour les enseignants
# Ces données seront chargées depuis l'API via load_unavailabilities()
indisponibilites_enseignants: list[IndisponibiliteEnseignant] = []

# Exemple de contraintes pour les salles
# Ces données seront chargées depuis l'API via load_unavailabilities()
indisponibilites_salles: List[IndisponibiliteSalle] = []

def load_unavailabilities(week_id: int):
    """
    Charge les indisponibilités des enseignants depuis l'API.
    
    Args:
        week_id: L'ID de la semaine pour laquelle charger les indisponibilités
    """
    global indisponibilites_enseignants
    
    # Charger les indisponibilités des enseignants
    indisponibilites_enseignants = fetch_teacher_availabilities(week_id)
    
    print(f"Indisponibilités enseignants chargées pour la semaine {week_id}:")
    print(f"  - {len(indisponibilites_enseignants)} créneaux d'indisponibilité")

# Mock des cours de la semaine 3 des trois années
i = [0]

def incrementer(valeur: List[int]) -> int:
    """
    Incrémente un entier contenu dans une liste (par référence) et retourne la nouvelle valeur.

    Args:
        valeur: Une liste contenant un entier à la position 0.

    Returns:
        L'entier incrémenté.
    """
    valeur[0] += 1
    return valeur[0]

# cours : List[Cours] = [

#     Cours(incrementer(i), get_matiere(7), [get_groupe(1), get_groupe(2)], TypeCours.TD, [get_enseignant(3)], 4, [get_salle(15)], False), # BUT1 S3 -- Lundi
#     Cours(incrementer(i), get_matiere(3), [get_groupe(1), get_groupe(2)], TypeCours.TD, [get_enseignant(2)], 4, [get_salle(14)], False),
#     Cours(incrementer(i), get_matiere(7), [get_groupe(3), get_groupe(4)], TypeCours.TD, [get_enseignant(3)], 4, [get_salle(15)], False),
#     Cours(incrementer(i), get_matiere(3), [get_groupe(5), get_groupe(6)], TypeCours.TD, [get_enseignant(6)], 4, [get_salle(14)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(5), get_groupe(6)], TypeCours.TD, [get_enseignant(17)], 3, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(5), [get_groupe(1), get_groupe(2), get_groupe(3), get_groupe(4), get_groupe(5), get_groupe(6)], TypeCours.CM, [get_enseignant(1)], 4, [get_salle(18)], False),
#     Cours(incrementer(i), get_matiere(12), [get_groupe(2)], TypeCours.TP, [get_enseignant(20)], 4, [get_salle(3)], False),
#     Cours(incrementer(i), get_matiere(5), [get_groupe(3), get_groupe(4)], TypeCours.TD, [get_enseignant(1)], 4, [get_salle(18)], False),
#     Cours(incrementer(i), get_matiere(3), [get_groupe(3), get_groupe(4)], TypeCours.TD, [get_enseignant(25)], 4, [get_salle(15)], False),
#     Cours(incrementer(i), get_matiere(7), [get_groupe(5), get_groupe(6)], TypeCours.TD, [get_enseignant(3)], 4, [get_salle(15)], False),# -- Mardi
#     Cours(incrementer(i), get_matiere(3), [get_groupe(1), get_groupe(2), get_groupe(3), get_groupe(4), get_groupe(5), get_groupe(6)], TypeCours.CM, [get_enseignant(5)], 3, [get_salle(18)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(1), get_groupe(2), get_groupe(3), get_groupe(4), get_groupe(5), get_groupe(6)], TypeCours.CM, [get_enseignant(17)], 3, [get_salle(18)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(1), get_groupe(2)], TypeCours.TD, [get_enseignant(17)], 4, [get_salle(15)], False),
#     Cours(incrementer(i), get_matiere(7), [get_groupe(1)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(2)], TypeCours.TP, [get_enseignant(17)], 4, [get_salle(10)], False),
#     Cours(incrementer(i), get_matiere(4), [get_groupe(1), get_groupe(2)], TypeCours.TD, [get_enseignant(26)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(7), [get_groupe(3)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(12), [get_groupe(4)], TypeCours.TP, [get_enseignant(20)], 4, [get_salle(3)], False),
#     Cours(incrementer(i), get_matiere(4), [get_groupe(5), get_groupe(6)], TypeCours.TD, [get_enseignant(6)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(13), [get_groupe(6)], TypeCours.TP, [get_enseignant(16)], 4, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(8), [get_groupe(1), get_groupe(2), get_groupe(3), get_groupe(4), get_groupe(5), get_groupe(6)], TypeCours.CM, [get_enseignant(2)], 3, [get_salle(18)], False),  # -- Mercredi
#     Cours(incrementer(i), get_matiere(3), [get_groupe(1), get_groupe(2), get_groupe(3), get_groupe(4), get_groupe(5), get_groupe(6)], TypeCours.CM, [get_enseignant(5)], 3, [get_salle(18)], False),
#     Cours(incrementer(i), get_matiere(12), [get_groupe(1)], TypeCours.TP, [get_enseignant(20)], 3, [get_salle(3)], False),
#     Cours(incrementer(i), get_matiere(13), [get_groupe(2)], TypeCours.TP, [get_enseignant(16)], 3, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(4), [get_groupe(1), get_groupe(2)], TypeCours.TD, [get_enseignant(26)], 3, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(3), get_groupe(4)], TypeCours.TD, [get_enseignant(17)], 3, [get_salle(14)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(3)], TypeCours.TP, [get_enseignant(17)], 3, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(13), [get_groupe(4)], TypeCours.TP, [get_enseignant(16)], 3, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(8), [get_groupe(5), get_groupe(6)], TypeCours.TD, [get_enseignant(18)], 3, [get_salle(15)], False),
#     Cours(incrementer(i), get_matiere(12), [get_groupe(6)], TypeCours.TP, [get_enseignant(20)], 3, [get_salle(3)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(1)], TypeCours.TP, [get_enseignant(17)], 4, [get_salle(7)], False), # -- Jeudi
#     Cours(incrementer(i), get_matiere(13), [get_groupe(3)], TypeCours.TP, [get_enseignant(16)], 4, [get_salle(10)], False),
#     Cours(incrementer(i), get_matiere(12), [get_groupe(3)], TypeCours.TP, [get_enseignant(20)], 4, [get_salle(3)], False),
#     Cours(incrementer(i), get_matiere(7), [get_groupe(4)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(8), [get_groupe(3), get_groupe(4)], TypeCours.TD, [get_enseignant(24)], 4, [get_salle(15)], False),
#     Cours(incrementer(i), get_matiere(6), [get_groupe(5)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(6)], TypeCours.TP, [get_enseignant(17)], 4, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(5), [get_groupe(5), get_groupe(6)], TypeCours.TD, [get_enseignant(1)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(8), [get_groupe(1), get_groupe(2)], TypeCours.TD, [get_enseignant(2)], 4, [get_salle(15)], False), # -- Vendredi
#     Cours(incrementer(i), get_matiere(5), [get_groupe(1), get_groupe(2)], TypeCours.TD, [get_enseignant(2)], 4, [get_salle(15)], False),
#     Cours(incrementer(i), get_matiere(13), [get_groupe(1)], TypeCours.TP, [get_enseignant(16)], 4, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(7), [get_groupe(2)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(4)], TypeCours.TP, [get_enseignant(17)], 4, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(4), [get_groupe(3), get_groupe(4)], TypeCours.TD, [get_enseignant(21)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(4), [get_groupe(3), get_groupe(4)], TypeCours.TD, [get_enseignant(21)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(10), [get_groupe(5)], TypeCours.TP, [get_enseignant(17)], 4, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(12), [get_groupe(5)], TypeCours.TP, [get_enseignant(20)], 4, [get_salle(3)], False),
#     Cours(incrementer(i), get_matiere(4), [get_groupe(5), get_groupe(6)], TypeCours.TD, [get_enseignant(6)], 4, [get_salle(17)], False), # 111 - 112
#     Cours(incrementer(i), get_matiere(13), [get_groupe(5)], TypeCours.TP, [get_enseignant(16)], 4, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(7), [get_groupe(6)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(44), [get_groupe(7), get_groupe(8), get_groupe(9), get_groupe(10)], TypeCours.CM, [get_enseignant(7)], 3, [get_salle(1)], False), # BUT2 S3 -- Lundi
#     Cours(incrementer(i), get_matiere(54), [get_groupe(7), get_groupe(8), get_groupe(9), get_groupe(10)], TypeCours.CM, [get_enseignant(16)], 3, [get_salle(1)], False),
#     Cours(incrementer(i), get_matiere(48), [get_groupe(7), get_groupe(8), get_groupe(9), get_groupe(10)], TypeCours.CM, [get_enseignant(8)], 3, [get_salle(1)], False),
#     Cours(incrementer(i), get_matiere(55), [get_groupe(7), get_groupe(8)], TypeCours.SAE, [], 4, [get_salle(14)], False), # 111 - 112
#     Cours(incrementer(i), get_matiere(55), [get_groupe(9), get_groupe(10)], TypeCours.SAE, [], 4, [get_salle(14)], False), # 104 - 105
#     Cours(incrementer(i), get_matiere(57), [get_groupe(7), get_groupe(8)], TypeCours.SAE, [get_enseignant(6)], 2, [get_salle(15)], False), # -- Mardi
#     Cours(incrementer(i), get_matiere(44), [get_groupe(7)], TypeCours.TP, [get_enseignant(7)], 4, [get_salle(10)], False),
#     Cours(incrementer(i), get_matiere(47), [get_groupe(8)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(47), [get_groupe(9)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(44), [get_groupe(10)], TypeCours.TP, [get_enseignant(7)], 4, [get_salle(10)], False),
#     Cours(incrementer(i), get_matiere(49), [get_groupe(9), get_groupe(10)], TypeCours.TD, [get_enseignant(6)], 4, [get_salle(15)], False),
#     Cours(incrementer(i), get_matiere(53), [get_groupe(9), get_groupe(10)], TypeCours.TD, [get_enseignant(16)], 4, [get_salle(14)], False),
#     Cours(incrementer(i), get_matiere(51), [get_groupe(9), get_groupe(10)], TypeCours.TD, [get_enseignant(9)], 4, [get_salle(14)], False),
#     Cours(incrementer(i), get_matiere(51), [get_groupe(7), get_groupe(8), get_groupe(9), get_groupe(10)], TypeCours.CM, [get_enseignant(9)], 3, [get_salle(1)], False), # -- Mercredi
#     Cours(incrementer(i), get_matiere(42), [get_groupe(7), get_groupe(8), get_groupe(9), get_groupe(10)], TypeCours.CM, [get_enseignant(4)], 4, [get_salle(1)], False),
#     Cours(incrementer(i), get_matiere(47), [get_groupe(7), get_groupe(8)], TypeCours.TD, [get_enseignant(3)], 4, [get_salle(1)], False),
#     Cours(incrementer(i), get_matiere(48), [get_groupe(7), get_groupe(8)], TypeCours.TD, [get_enseignant(8)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(48), [get_groupe(9), get_groupe(10)], TypeCours.TD, [get_enseignant(8)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(47), [get_groupe(9), get_groupe(10)], TypeCours.TD, [get_enseignant(3)], 4, [get_salle(1)], False),
#     Cours(incrementer(i), get_matiere(57), [get_groupe(9), get_groupe(10)], TypeCours.SAE, [get_enseignant(1)], 2, [get_salle(2)], False), # -- Jeudi
#     Cours(incrementer(i), get_matiere(49), [get_groupe(7), get_groupe(8)], TypeCours.TD, [get_enseignant(5)], 4, [get_salle(15)], False),
#     Cours(incrementer(i), get_matiere(53), [get_groupe(9), get_groupe(10)], TypeCours.TD, [get_enseignant(16)], 4, [get_salle(14)], False),
#     Cours(incrementer(i), get_matiere(41), [get_groupe(8)], TypeCours.TP, [get_enseignant(27)], 4, [get_salle(10)], False), # -- Vendredi
#     Cours(incrementer(i), get_matiere(47), [get_groupe(7)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(44), [get_groupe(8)], TypeCours.TP, [get_enseignant(6)], 4, [get_salle(11)], False),
#     Cours(incrementer(i), get_matiere(51), [get_groupe(7), get_groupe(8)], TypeCours.TD, [get_enseignant(9)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(52), [get_groupe(7), get_groupe(8)], TypeCours.TD, [get_enseignant(20)], 4, [get_salle(4)], False),
#     Cours(incrementer(i), get_matiere(41), [get_groupe(7)], TypeCours.TP, [get_enseignant(28)], 4, [get_salle(11)], False),
#     Cours(incrementer(i), get_matiere(44), [get_groupe(9)], TypeCours.TP, [get_enseignant(6)], 4, [get_salle(11)], False),
#     Cours(incrementer(i), get_matiere(47), [get_groupe(10)], TypeCours.TP, [get_enseignant(3)], 4, [get_salle(6)], False),
#     Cours(incrementer(i), get_matiere(41), [get_groupe(9)], TypeCours.TP, [get_enseignant(27)], 4, [get_salle(10)], False),
#     Cours(incrementer(i), get_matiere(52), [get_groupe(9), get_groupe(10)], TypeCours.TD, [get_enseignant(20)], 4, [get_salle(4)], False),
#     Cours(incrementer(i), get_matiere(41), [get_groupe(10)], TypeCours.TP, [get_enseignant(6)], 4, [get_salle(10)], False),
#     # BUT3 S3 -- Lundi TODO
#     Cours(incrementer(i), get_matiere(82), [get_groupe(11), get_groupe(12)], TypeCours.TD, [get_enseignant(8)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(84), [get_groupe(12)], TypeCours.TP, [get_enseignant(20)], 2, [get_salle(4)], False),
#     Cours(incrementer(i), get_matiere(84), [get_groupe(11)], TypeCours.TP, [get_enseignant(20)], 2, [get_salle(4)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(11), get_groupe(12)], TypeCours.SAE, [get_enseignant(2)], 4, [get_salle(17)], False), # 108 - 109
#     Cours(incrementer(i), get_matiere(85), [get_groupe(11), get_groupe(12)], TypeCours.SAE, [get_enseignant(2)], 4, [get_salle(17)], False), # 108 - 109
#     Cours(incrementer(i), get_matiere(79), [get_groupe(11), get_groupe(12)], TypeCours.TD, [get_enseignant(12)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(84), [get_groupe(13)], TypeCours.TP, [get_enseignant(20)], 2, [get_salle(4)], False),
#     Cours(incrementer(i), get_matiere(82), [get_groupe(13)], TypeCours.TD, [get_enseignant(8)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(13)], TypeCours.SAE, [get_enseignant(30)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(13)], TypeCours.SAE, [get_enseignant(30)], 4, [get_salle(5)], False),
#     # -- Mardi
#     Cours(incrementer(i), get_matiere(82), [get_groupe(11), get_groupe(12)], TypeCours.TD, [get_enseignant(8)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(84), [get_groupe(11), get_groupe(12)], TypeCours.TD, [get_enseignant(20)], 4, [get_salle(4)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(11), get_groupe(12)], TypeCours.SAE, [], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(81), [get_groupe(11), get_groupe(12)], TypeCours.TD, [get_enseignant(2)], 4, [get_salle(1)], False),
#     Cours(incrementer(i), get_matiere(82), [get_groupe(13)], TypeCours.TD, [get_enseignant(8)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(81), [get_groupe(13)], TypeCours.TD, [get_enseignant(2)], 4, [get_salle(1)], False),
#     Cours(incrementer(i), get_matiere(84), [get_groupe(13)], TypeCours.TD, [get_enseignant(20)], 4, [get_salle(4)], False),
#     Cours(incrementer(i), get_matiere(79), [get_groupe(13)], TypeCours.TD, [get_enseignant(12)], 4, [get_salle(5)], False),
#     # -- Mercredi
#     Cours(incrementer(i), get_matiere(73), [get_groupe(11)], TypeCours.TP, [get_enseignant(13)], 4, [get_salle(11)], False),
#     Cours(incrementer(i), get_matiere(76), [get_groupe(12)], TypeCours.TP, [get_enseignant(4)], 4, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(11)], TypeCours.SAE, [], 4, [get_salle(7)], False),
#     Cours(incrementer(i), get_matiere(73), [get_groupe(12)], TypeCours.TP, [get_enseignant(13)], 4, [get_salle(11)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(11), get_groupe(12)], TypeCours.SAE, [], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(76), [get_groupe(11)], TypeCours.TP, [get_enseignant(4)], 4, [get_salle(11)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(11), get_groupe(12)], TypeCours.SAE, [], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(76), [get_groupe(11)], TypeCours.TP, [get_enseignant(4)], 4, [get_salle(11)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(11), get_groupe(12)], TypeCours.SAE, [], 4, [get_salle(5)], False),
#     # -- Jeudi
#     Cours(incrementer(i), get_matiere(77), [get_groupe(12)], TypeCours.TP, [get_enseignant(6)], 4, [get_salle(11)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(12)], TypeCours.SAE, [], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(77), [get_groupe(11)], TypeCours.TP, [get_enseignant(6)], 4, [get_salle(10)], False),
#     Cours(incrementer(i), get_matiere(73), [get_groupe(13)], TypeCours.TP, [get_enseignant(13)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(77), [get_groupe(13)], TypeCours.TP, [get_enseignant(6)], 4, [get_salle(11)], False),
#     # -- Vendredi
#     Cours(incrementer(i), get_matiere(78), [get_groupe(11), get_groupe(12), get_groupe(13)], TypeCours.CM, [get_enseignant(14)], 4, [get_salle(1)], False),
#     Cours(incrementer(i), get_matiere(78), [get_groupe(11), get_groupe(12)], TypeCours.TD, [get_enseignant(29)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(11), get_groupe(12)], TypeCours.SAE, [], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(80), [get_groupe(11), get_groupe(12)], TypeCours.TD, [get_enseignant(10)], 4, [get_salle(5)], False),
#     Cours(incrementer(i), get_matiere(78), [get_groupe(13)], TypeCours.TD, [get_enseignant(14)], 4, [get_salle(2)], False),
#     Cours(incrementer(i), get_matiere(85), [get_groupe(13)], TypeCours.SAE, [], 4, [get_salle(17)], False), # 108 - 109
#     Cours(incrementer(i), get_matiere(85), [get_groupe(13)], TypeCours.SAE, [], 4, [get_salle(17)], False), # 108 - 109
#     Cours(incrementer(i), get_matiere(80), [get_groupe(13)], TypeCours.TD, [get_enseignant(10)], 4, [get_salle(5)], False),
    
# ]