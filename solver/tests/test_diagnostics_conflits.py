"""
Tests de détection précise des conflits dans `diagnostiquer_cours` :
au lieu de renvoyer un « conflit global (rentre théoriquement) », le diagnostic croise les créneaux
candidats avec les jours fériés et l'emploi du temps réellement généré.
"""

from __future__ import annotations

from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle
from orchestration.diagnostics import CoursPlace, diagnostiquer_cours, publics_du_cours
from orchestration.indisponibilites import Indisponibilites
from orchestration.options import Options

SALLE_1 = Salle(1, "B101", 30, 0, 30)
SALLE_2 = Salle(2, "B102", 30, 0, 30)
MATIERE = Matiere(1, "R1.01", "Init Dev")
GROUPE_1 = Groupe(1, "G1", 20, type=TypeGroupe.GROUPE)
GROUPE_2 = Groupe(2, "G2", 20, type=TypeGroupe.GROUPE)


def _uniquement_lundi_8_10(enseignant: Enseignant) -> list[IndisponibiliteEnseignant]:
    indispos = [IndisponibiliteEnseignant(1, enseignant.code, Jour.LUNDI, "10:00", "19:30")]
    for idx, jour in enumerate(
        (Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI), start=2
    ):
        indispos.append(IndisponibiliteEnseignant(idx, enseignant.code, jour, "08:00", "19:30"))
    return indispos


def test_bloque_par_jours_feries() -> None:
    ens = Enseignant(1, "ENS1", "Nom", "Prénom")
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande(None, jours_feries={0, 1, 2, 3, 4})

    code, reason = diagnostiquer_cours(c, [SALLE_1], Indisponibilites([], [], options), options)

    assert code == "HOLIDAY"
    assert "JOURS FÉRIÉS" in reason
    assert "théoriquement" not in reason


def test_bloque_par_occupation_du_groupe() -> None:
    ens = Enseignant(1, "ENS1", "Nom", "Prénom")
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande(None)
    indispos = Indisponibilites(_uniquement_lundi_8_10(ens), [], options)

    deja_place = CoursPlace(
        id_cours=0,
        code="R1.02",
        nom_groupe="G1",
        publics=publics_du_cours(c),
        id_jour=0,
        debut=0,
        fin=4,
        duree_minutes=120,
        salle_numeros=frozenset(["B102"]),
        enseignant_ids=frozenset([99]),
    )

    code, reason = diagnostiquer_cours(
        c, [SALLE_1, SALLE_2], indispos, options, cours_places_edt=[deja_place]
    )

    assert code == "GROUP_CONFLICT"
    assert "G1" in reason
    assert "théoriquement" not in reason


def test_bloque_par_occupation_enseignant() -> None:
    ens = Enseignant(1, "ENS1", "Nom", "Prénom")
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande(None)
    indispos = Indisponibilites(_uniquement_lundi_8_10(ens), [], options)

    deja_place = CoursPlace(
        id_cours=0,
        code="R1.02",
        nom_groupe="G2",
        publics=frozenset(["G2"]),
        id_jour=0,
        debut=0,
        fin=4,
        duree_minutes=120,
        salle_numeros=frozenset(["B102"]),
        enseignant_ids=frozenset([ens.id]),
    )

    code, reason = diagnostiquer_cours(
        c, [SALLE_1, SALLE_2], indispos, options, cours_places_edt=[deja_place]
    )

    assert code == "TEACHER_CONFLICT"
    assert "ENS1" in reason
    assert "théoriquement" not in reason


def test_bloque_par_plafond_quotidien_enseignant() -> None:
    ens = Enseignant(1, "ENS1", "Nom", "Prénom", plafond_jour=180)
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande(None)
    indispos = Indisponibilites(_uniquement_lundi_8_10(ens), [], options)

    # Enseignant déjà pris 2 h lundi après-midi : ajouter 2 h dépasserait son plafond de 3 h/jour
    deja_place = CoursPlace(
        id_cours=0,
        code="R1.02",
        nom_groupe="G2",
        publics=frozenset(["G2"]),
        id_jour=0,
        debut=12,
        fin=16,
        duree_minutes=120,
        salle_numeros=frozenset(["B102"]),
        enseignant_ids=frozenset([ens.id]),
    )

    code, reason = diagnostiquer_cours(
        c, [SALLE_1, SALLE_2], indispos, options, cours_places_edt=[deja_place]
    )

    assert code == "TEACHER_DAILY_LIMIT"
    assert "ENS1" in reason


def test_bloque_par_cours_consecutifs_enseignant() -> None:
    ens = Enseignant(1, "ENS1", "Nom", "Prénom", plafond_jour=600, max_consecutifs=1)
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande(None)
    indispos = Indisponibilites(_uniquement_lundi_8_10(ens), [], options)

    # Enseignant a déjà un cours de 10:00 à 12:00 (debut=4, fin=8) : 08:00-10:00 ferait 2 d'affilée
    deja_place = CoursPlace(
        id_cours=0,
        code="R1.02",
        nom_groupe="G2",
        publics=frozenset(["G2"]),
        id_jour=0,
        debut=4,
        fin=8,
        duree_minutes=120,
        salle_numeros=frozenset(["B102"]),
        enseignant_ids=frozenset([ens.id]),
    )

    code, reason = diagnostiquer_cours(
        c, [SALLE_1, SALLE_2], indispos, options, cours_places_edt=[deja_place]
    )

    assert code == "TEACHER_CONSECUTIVE_LIMIT"
    assert "ENS1" in reason


def test_bloque_par_occupation_des_salles() -> None:
    ens = Enseignant(1, "ENS1", "Nom", "Prénom")
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande(None)
    indispos = Indisponibilites(_uniquement_lundi_8_10(ens), [], options)

    # Seule SALLE_1 existe et elle est déjà prise lundi 08:00-10:00 par G2 avec un autre prof
    deja_place = CoursPlace(
        id_cours=0,
        code="R1.02",
        nom_groupe="G2",
        publics=frozenset(["G2"]),
        id_jour=0,
        debut=0,
        fin=4,
        duree_minutes=120,
        salle_numeros=frozenset(["B101"]),
        enseignant_ids=frozenset([99]),
    )

    code, reason = diagnostiquer_cours(
        c, [SALLE_1], indispos, options, cours_places_edt=[deja_place]
    )

    assert code == "ROOM_CONFLICT"
    assert "SALLES" in reason


def test_arret_limite_de_temps_quand_un_creneau_reste_libre() -> None:
    ens = Enseignant(1, "ENS1", "Nom", "Prénom")
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande(None)
    indispos = Indisponibilites(_uniquement_lundi_8_10(ens), [], options)

    code, reason = diagnostiquer_cours(
        c, [SALLE_1], indispos, options, cours_places_edt=[], est_optimal=False
    )

    assert code == "SOLVER_TIME_LIMIT"
    assert "temps imparti" in reason


def test_un_cours_en_autonomie_sans_enseignant_est_diagnostique() -> None:
    # Sans enseignant ni enseignants possibles (`enseignants_possibles` vaut None)
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [], 2.0, is_autonomous=True)
    options = Options.depuis_demande(None)

    code, _ = diagnostiquer_cours(
        c, [SALLE_1], Indisponibilites([], [], options), options, cours_places_edt=[]
    )

    assert code == "GLOBAL_CONFLICT"


def test_le_samedi_apres_midi_n_est_pas_un_creneau_libre() -> None:
    # Samedi autorisé, mais il ferme à 13:00 : l'enseignant, libre seulement le samedi après-midi,
    # n'a aucun créneau, et le diagnostic ne doit pas dire qu'il en reste un
    ens = Enseignant(1, "ENS1", "Nom", "Prénom")
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande({"USE_CONSTRAINT_SATURDAY": False})
    jours_bloques = (Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI)
    plages = [
        IndisponibiliteEnseignant(idx, ens.code, jour, "08:00", "19:30")
        for idx, jour in enumerate(jours_bloques, start=1)
    ]
    plages.append(IndisponibiliteEnseignant(6, ens.code, Jour.SAMEDI, "08:00", "13:00"))
    indispos = Indisponibilites(plages, [], options)

    code, _ = diagnostiquer_cours(
        c, [SALLE_1], indispos, options, cours_places_edt=[], est_optimal=False
    )

    assert code == "NOT_SCHEDULED"


def test_une_suite_de_cours_qui_ne_touche_pas_le_cours_ne_le_bloque_pas() -> None:
    # 08:00-10:00 et 10:00-12:00 déjà enchaînés (plus que la limite d'un cours) : le cours de
    # 14:00-16:00 n'en fait pas partie, la limite de cours consécutifs ne l'empêche pas
    ens = Enseignant(1, "ENS1", "Nom", "Prénom", max_consecutifs=1)
    c = Cours(10, MATIERE, [GROUPE_1], TypeCours.TD, [ens], 2.0)
    options = Options.depuis_demande(None)
    plages = [
        IndisponibiliteEnseignant(1, ens.code, Jour.LUNDI, "12:00", "14:00"),
        IndisponibiliteEnseignant(2, ens.code, Jour.LUNDI, "16:00", "19:30"),
    ]
    for idx, jour in enumerate(
        (Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI), start=3
    ):
        plages.append(IndisponibiliteEnseignant(idx, ens.code, jour, "08:00", "19:30"))
    indispos = Indisponibilites(plages, [], options)
    deja_places = [
        CoursPlace(
            id_cours=id_cours,
            code="R1.02",
            nom_groupe="G2",
            publics=frozenset(["G2"]),
            id_jour=0,
            debut=debut,
            fin=debut + 4,
            duree_minutes=120,
            salle_numeros=frozenset(["B102"]),
            enseignant_ids=frozenset([ens.id]),
        )
        for id_cours, debut in ((0, 0), (1, 4))
    ]

    code, _ = diagnostiquer_cours(
        c, [SALLE_1, SALLE_2], indispos, options, cours_places_edt=deja_places
    )

    assert code == "GLOBAL_CONFLICT"
