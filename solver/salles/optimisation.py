"""
Optimisation de l'attribution des salles :
1. Contrainte stricte amphis : seuls les cours concernant une promotion complète
   (promotion entière, typiquement les CM) ont le droit d'utiliser un amphithéâtre.
   Les groupes et sous-groupes (TD, TP) ne peuvent jamais être placés en amphi.
2. Optimisation par rapport à la taille : placer les plus petits groupes dans les plus
   petites salles possibles selon le nombre de places (minimisation du surplus de places
   pour préserver les grandes salles).
"""

from __future__ import annotations

from typing import Sequence
from models.cours import Cours
from models.groupe import TypeGroupe
from models.salle import Salle

# Salles considérées comme des amphithéâtres
# À l'IUT : AmpA, AmpB, AC (Amphi C / Amphi Central), ou toute salle nommée "Amphi*",
# ou ayant une capacité >= 100 places.
CAPACITE_SEUIL_AMPHI = 100


# Pénalité incitant le solveur à faire passer en priorité les salles normales (non-amphis)
# plutôt que de consommer un amphi si une salle normale suffisante est disponible.
POIDS_PREFERENCE_NON_AMPHI = 50

# Une évaluation peut en théorie se tenir dans n'importe quelle salle (#272) : rien n'empêche de la
# placer dans une salle dont la capacité examen ne suffit pas pour l'effectif. On essaie malgré
# tout de l'éviter : cette pénalité compte par place manquante.
POIDS_CAPACITE_EXAMEN_INSUFFISANTE = 200

# Quand aucune salle seule ne loge l'évaluation en condition examen, elle peut être répartie sur
# deux salles dont les capacités examen réunies suffisent. Coût fixe de la répartition, sans la
# pénalité de jumelage habituelle : le solveur répartit dès qu'il manque 3 places ou plus dans la
# meilleure salle seule (3 × 200 = 600 > 405, alors que 2 × 200 = 400 < 405).
POIDS_REPARTITION_EVALUATION = 405
NB_SALLES_REPARTITION_EVALUATION = 2


def est_un_amphi(salle: Salle) -> bool:
    """Détermine si une salle est un amphithéâtre."""
    nom = (salle.numero or "").strip().lower()
    if nom.startswith("amp") or "amphi" in nom or nom == "ac":
        return True
    if salle.capacite >= CAPACITE_SEUIL_AMPHI:
        return True
    return False


def est_promotion_complete(cours: Cours) -> bool:
    """
    Vérifie si le cours s'adresse à une promotion entière.
    Règles absolues :
    - Les amphis sont réservés UNIQUEMENT aux promotions entières.
    - Tout cours de TD, TP, ou SAE s'adressant à un groupe ou sous-groupe est STRICTEMENT INTERDIT en amphi.
    """
    # 1. Vérification par le type de cours : TD et TP ne vont JAMAIS en amphi
    type_cours = getattr(cours, "type_cours", None)
    if type_cours in ("TD", "TP") or getattr(type_cours, "value", None) in ("TD", "TP"):
        return False
    type_str = str(getattr(cours, "type", "")).upper()
    if type_str in ("TD", "TP"):
        return False

    # 2. Vérification par les groupes rattachés
    if not cours.groupes:
        return False

    # Si l'un des groupes attachés est de type GROUPE ou SOUS_GROUPE -> INTERDIT EN AMPHI
    for g in cours.groupes:
        g_type = getattr(g, "type", None)
        if g_type in (TypeGroupe.GROUPE, TypeGroupe.SOUS_GROUPE, "GROUPE", "SOUS_GROUPE"):
            return False

    # Vérification par le nom : toute subdivision (g1, g2, g3, g4, g5, g6, g7, g8, td, tp...) est exclue
    nom_groupe = (cours.nom_groupe or "").lower() if hasattr(cours, "nom_groupe") else ""
    if any(pattern in nom_groupe for pattern in ("td", "tp", "sous-groupe")) or any(f"g{i}" in nom_groupe for i in range(1, 20)):
        return False

    # 3. Le cours doit explicitement cibler la PROMOTION entière
    for g in cours.groupes:
        if getattr(g, "type", None) in (TypeGroupe.PROMOTION, "PROMOTION"):
            return True

    # 4. CM visant la promo
    if type_str == "CM" and len(cours.groupes) == 1:
        return True

    return False


def salle_autorisee_pour_cours(cours: Cours, salle: Salle) -> bool:
    """
    Contrainte stricte :
    - Un amphi est STRICTEMENT réservé aux promotions complètes.
    - Les groupes de TP et TD ne peuvent JAMAIS aller en amphi.
    """
    if est_un_amphi(salle) and not est_promotion_complete(cours):
        return False
    return True


def surplus_capacite_salle(cours: Cours, salle: Salle, pour_examen: bool = False) -> int:
    """
    Mesure l'écart entre la capacité de la salle et l'effectif du cours : la capacité examen pour
    une évaluation (#272), la capacité normale sinon.
    Plus le surplus est grand, plus la salle est surdimensionnée pour ce groupe.
    Minimiser ce surplus incite le solveur à choisir la plus petite salle adaptée.
    """
    capacite = salle.capacite_examen if pour_examen else salle.capacite
    return max(0, capacite - cours.effectif)


def manque_capacite_examen(cours: Cours, salle: Salle) -> int:
    """
    Places manquantes dans une salle pour accueillir l'effectif du cours en condition examen.
    Une évaluation peut malgré tout y être placée (#272) : minimiser ce manque incite le solveur à
    préférer une salle à la capacité examen suffisante, sans jamais refuser les autres.
    """
    return max(0, cours.effectif - salle.capacite_examen)


def surplus_capacite_jumelage(cours: Cours, salles: Sequence[Salle], pour_examen: bool = False) -> int:
    """
    Surplus de capacité cumulée pour un jumelage de salles.
    """
    capacite_totale = sum((s.capacite_examen if pour_examen else s.capacite) for s in salles)
    return max(0, capacite_totale - cours.effectif)
