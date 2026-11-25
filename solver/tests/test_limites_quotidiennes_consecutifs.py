"""
Tests des contraintes par statut d'enseignant :
- Volume horaire quotidien maximum (USE_CONSTRAINT_TEACHER_DAILY_HOURS_LIMIT)
- Nombre maximum de cours consécutifs (USE_CONSTRAINT_TEACHER_CONSECUTIVE_LIMIT)
"""

from __future__ import annotations

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from tests.categories import ENSEIGNANT, ENSEIGNANT_CHERCHEUR, VACATAIRE

SALLE = Salle(1, "B101", 40, 20, 40)
GROUPE = Groupe(1, "BUT1 G1", 20, type=TypeGroupe.GROUPE)

ENS_CHERCHEUR = Enseignant(1, "RCH", "Curie", "Marie", **ENSEIGNANT_CHERCHEUR)
ENS_VACATAIRE = Enseignant(2, "VAC", "Dupont", "Jean", **VACATAIRE)
ENS_TITULAIRE = Enseignant(3, "STF", "Martin", "Claire", **ENSEIGNANT)


def cours(id_cours: int, duree: float, enseignant: Enseignant, **kwargs) -> Cours:
    return Cours(
        id_cours,
        Matiere(id_cours, f"R{id_cours}", f"Matiere {id_cours}"),
        [GROUPE],
        TypeCours.TD,
        [enseignant],
        duree,
        **kwargs,
    )


def bloquer_jours_sauf(code_enseignant: str, jour_libre: Jour) -> list[IndisponibiliteEnseignant]:
    """Bloque tous les jours ouvrés sauf `jour_libre` pour forcer les cours sur ce jour."""
    jours_a_bloquer = [
        Jour.LUNDI,
        Jour.MARDI,
        Jour.MERCREDI,
        Jour.JEUDI,
        Jour.VENDREDI,
        Jour.SAMEDI,
    ]
    return [
        IndisponibiliteEnseignant(i, code_enseignant, j, "08:00", "19:30")
        for i, j in enumerate(jours_a_bloquer)
        if j != jour_libre
    ]


def test_plafond_quotidien_chercheur_limite_a_4h() -> None:
    # 3 cours de 2 h = 6 h pour un chercheur (limite quotidienne : 4 h).
    # Tous les jours sauf lundi sont bloqués : au plus 2 cours (4 h) peuvent être placés.
    c1 = cours(1, 2.0, ENS_CHERCHEUR)
    c2 = cours(2, 2.0, ENS_CHERCHEUR)
    c3 = cours(3, 2.0, ENS_CHERCHEUR)
    indispos = bloquer_jours_sauf(ENS_CHERCHEUR.code, Jour.LUNDI)

    resultat = do_generation([c1, c2, c3], [SALLE], indispos, [], None)

    assert len(resultat["events"]) == 2
    assert len(resultat["errors"]) == 1


def test_sans_contrainte_quotidienne_le_chercheur_peut_depasser_4h() -> None:
    c1 = cours(1, 2.0, ENS_CHERCHEUR)
    c2 = cours(2, 2.0, ENS_CHERCHEUR)
    c3 = cours(3, 2.0, ENS_CHERCHEUR)
    indispos = bloquer_jours_sauf(ENS_CHERCHEUR.code, Jour.LUNDI)

    resultat = do_generation(
        [c1, c2, c3],
        [SALLE],
        indispos,
        [],
        {"USE_CONSTRAINT_TEACHER_DAILY_HOURS_LIMIT": False},
    )

    assert len(resultat["events"]) == 3
    assert resultat["errors"] == []


def test_plafond_quotidien_vacataire_limite_a_6h() -> None:
    # 4 cours de 2 h = 8 h pour un vacataire (limite quotidienne : 6 h).
    # Tous les jours sauf lundi sont bloqués : au plus 3 cours (6 h) peuvent être placés.
    cours_liste = [cours(i, 2.0, ENS_VACATAIRE) for i in range(1, 5)]
    indispos = bloquer_jours_sauf(ENS_VACATAIRE.code, Jour.LUNDI)

    resultat = do_generation(cours_liste, [SALLE], indispos, [], None)

    assert len(resultat["events"]) == 3
    assert len(resultat["errors"]) == 1


def test_plafond_quotidien_titulaire_limite_a_7h_empeche_8h_le_meme_jour() -> None:
    # 4 cours de 2 h = 8 h pour un titulaire (STAFF).
    # La limite quotidienne de 7 h interdit d'enchaîner 8 h sur la même journée (#258).
    cours_liste = [cours(i, 2.0, ENS_TITULAIRE) for i in range(1, 5)]
    indispos = bloquer_jours_sauf(ENS_TITULAIRE.code, Jour.LUNDI)

    resultat = do_generation(cours_liste, [SALLE], indispos, [], None)

    assert len(resultat["events"]) == 3
    assert len(resultat["errors"]) == 1


def test_cours_consecutifs_chercheur_limite_a_2() -> None:
    # 3 cours d'1h30 pour un chercheur dans l'après-midi (limite consécutifs : 2).
    # Si l'après-midi est restreint à 13:30 - 18:00 (pile 3 créneaux d'1h30 consécutifs),
    # les 3 ne peuvent pas être enchaînés à la suite sans pause.
    c1 = cours(1, 1.5, ENS_CHERCHEUR)
    c2 = cours(2, 1.5, ENS_CHERCHEUR)
    c3 = cours(3, 1.5, ENS_CHERCHEUR)

    # Bloquer tous les jours sauf lundi, et bloquer le matin ainsi que la fin de journée
    indispos = bloquer_jours_sauf(ENS_CHERCHEUR.code, Jour.LUNDI)
    indispos.append(IndisponibiliteEnseignant(99, ENS_CHERCHEUR.code, Jour.LUNDI, "08:00", "13:30"))
    indispos.append(
        IndisponibiliteEnseignant(100, ENS_CHERCHEUR.code, Jour.LUNDI, "18:00", "19:30")
    )

    resultat = do_generation([c1, c2, c3], [SALLE], indispos, [], None)

    # Seuls 2 cours peuvent être placés consécutivement
    assert len(resultat["events"]) == 2
    assert len(resultat["errors"]) == 1


def test_sans_contrainte_consecutifs_le_chercheur_peut_enchainer_3_cours() -> None:
    c1 = cours(1, 1.5, ENS_CHERCHEUR)
    c2 = cours(2, 1.5, ENS_CHERCHEUR)
    c3 = cours(3, 1.5, ENS_CHERCHEUR)

    indispos = bloquer_jours_sauf(ENS_CHERCHEUR.code, Jour.LUNDI)
    indispos.append(IndisponibiliteEnseignant(99, ENS_CHERCHEUR.code, Jour.LUNDI, "08:00", "13:30"))
    indispos.append(
        IndisponibiliteEnseignant(100, ENS_CHERCHEUR.code, Jour.LUNDI, "18:00", "19:30")
    )

    resultat = do_generation(
        [c1, c2, c3],
        [SALLE],
        indispos,
        [],
        {
            "USE_CONSTRAINT_TEACHER_CONSECUTIVE_LIMIT": False,
            "USE_CONSTRAINT_TEACHER_DAILY_HOURS_LIMIT": False,
        },
    )

    assert len(resultat["events"]) == 3
    assert resultat["errors"] == []


def test_cours_consecutifs_titulaire_limite_a_3() -> None:
    # 4 cours d'1h30 pour un titulaire dans l'après-midi (limite consécutifs : 3).
    # Plage 13:30 - 19:30 (pile 6 h = 4 cours consécutifs de 1.5 h).
    # Les 4 ne peuvent pas être placés consécutivement sans pause.
    cours_liste = [cours(i, 1.5, ENS_TITULAIRE) for i in range(1, 5)]

    indispos = bloquer_jours_sauf(ENS_TITULAIRE.code, Jour.LUNDI)
    indispos.append(IndisponibiliteEnseignant(99, ENS_TITULAIRE.code, Jour.LUNDI, "08:00", "13:30"))

    resultat = do_generation(cours_liste, [SALLE], indispos, [], None)

    assert len(resultat["events"]) == 3
    assert len(resultat["errors"]) == 1


def test_cours_fixe_compte_dans_le_plafond_quotidien() -> None:
    # Un chercheur a déjà un cours fixé de 3 h le lundi (08:00-11:00).
    # Un nouveau cours de 2 h ne peut pas être placé le lundi (3 h + 2 h = 5 h > 4 h).
    c_fixe = cours(1, 3.0, ENS_CHERCHEUR, id_jour=0, heure_debut="08:00")
    c_nouveau = cours(2, 2.0, ENS_CHERCHEUR)

    indispos = bloquer_jours_sauf(ENS_CHERCHEUR.code, Jour.LUNDI)

    resultat = do_generation([c_fixe, c_nouveau], [SALLE], indispos, [], None)

    # Le cours fixe reste en place, le nouveau ne peut pas être placé le lundi
    assert len(resultat["events"]) == 1
    assert resultat["events"][0]["isFixed"] is True
    assert len(resultat["errors"]) == 1
