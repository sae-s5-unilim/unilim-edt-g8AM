"""Pause déjeuner réglée par année (#232) : une durée libre d'affilée dans une fenêtre, du lundi au
vendredi, pour chaque groupe et chaque enseignant ; le samedi ferme à 13:00, sans pause."""

from __future__ import annotations

from test_generation_baseline import ENSEIGNANT, SALLE, cours

from generation import do_generation
from models.cours import Cours, TypeCours
from models.groupe import Groupe, TypeGroupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere

SAMEDI = 5


def _libre_seulement_le_lundi(debut: str, fin: str) -> list[IndisponibiliteEnseignant]:
    autres_jours = [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
    return [
        IndisponibiliteEnseignant(i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(autres_jours)
    ] + [
        IndisponibiliteEnseignant(10, ENSEIGNANT.code, Jour.LUNDI, "08:00", debut),
        IndisponibiliteEnseignant(11, ENSEIGNANT.code, Jour.LUNDI, fin, "19:30"),
    ]


TROIS_COURS_D_UNE_HEURE = [cours(1, duree=1.0), cours(2, duree=1.0), cours(3, duree=1.0)]


def test_les_cours_d_un_groupe_laissent_une_heure_de_pause() -> None:
    # Libre de 11:00 à 14:00 : chaque cours d'1 h laisse seul une pause, mais les trois ensemble
    # rempliraient 11:00-14:00. Avec 1 h à garder entre 12:00 et 14:00, deux seulement sont placés.
    res = do_generation(
        TROIS_COURS_D_UNE_HEURE, [SALLE], _libre_seulement_le_lundi("11:00", "14:00"), [], {}
    )

    assert len(res["events"]) == 2
    assert len(res["errors"]) == 1


def test_la_fenetre_et_la_duree_reglees_sur_l_annee_sont_celles_du_solveur() -> None:
    libre = _libre_seulement_le_lundi("11:00", "14:00")

    # Pause de l'année entre 11:00 et 13:00 : même situation, deux cours seulement
    res = do_generation(
        TROIS_COURS_D_UNE_HEURE, [SALLE], libre, [], {}, pause=("11:00", "13:00", 60)
    )
    assert len(res["events"]) == 2

    # Pause entre 14:00 et 16:00, en dehors de leur plage : les trois sont placés
    res = do_generation(
        TROIS_COURS_D_UNE_HEURE, [SALLE], libre, [], {}, pause=("14:00", "16:00", 60)
    )
    assert len(res["events"]) == 3


def test_un_enseignant_garde_sa_pause_meme_entre_plusieurs_groupes() -> None:
    # Même enseignant, trois groupes : chaque groupe n'a qu'un cours, seule la pause de
    # l'enseignant empêche de les enchaîner de 11:00 à 14:00.
    def cours_du_groupe(id_cours: int) -> Cours:
        groupe = Groupe(
            20 + id_cours, f"BUT1 G{id_cours}", 25, type=TypeGroupe.GROUPE, promotion_id=3
        )
        return Cours(
            id_cours,
            Matiere(200 + id_cours, f"R2{id_cours}", "Dev"),
            [groupe],
            TypeCours.TD,
            [ENSEIGNANT],
            1.0,
        )

    res = do_generation(
        [cours_du_groupe(1), cours_du_groupe(2), cours_du_groupe(3)],
        [SALLE],
        _libre_seulement_le_lundi("11:00", "14:00"),
        [],
        {},
    )

    assert len(res["events"]) == 2
    assert len(res["errors"]) == 1


def test_le_samedi_ferme_a_13h_sans_pause() -> None:
    # Seul le samedi est ouvert, à partir de 11:30 : le cours de 1 h 30 finit à 13:00, dans la
    # fenêtre de pause des autres jours mais pas après la fermeture du samedi.
    autres_jours = [Jour.LUNDI, Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI]
    indispos = [
        IndisponibiliteEnseignant(i, ENSEIGNANT.code, jour, "08:00", "19:30")
        for i, jour in enumerate(autres_jours)
    ] + [IndisponibiliteEnseignant(10, ENSEIGNANT.code, Jour.SAMEDI, "08:00", "11:30")]

    res = do_generation([cours(1)], [SALLE], indispos, [], {"USE_CONSTRAINT_SATURDAY": False})

    [evenement] = res["events"]
    assert (evenement["dayIndex"], evenement["startTime"], evenement["endTime"]) == (
        SAMEDI,
        "11:30",
        "13:00",
    )


def test_entamer_la_fenetre_de_pause_est_un_dernier_recours() -> None:
    # Libre le lundi de 12:00 à 14:30 : un cours d'1 h tiendrait à 12:00 en laissant 13:00-14:00
    # libre, mais le solveur choisit 13:30, qui n'entame pas la pause habituelle (12:00-13:30).
    res = do_generation(
        [cours(1, duree=1.0)], [SALLE], _libre_seulement_le_lundi("12:00", "14:30"), [], {}
    )

    [evenement] = res["events"]
    assert evenement["startTime"] == "13:30"


def test_un_cours_qui_ne_peut_pas_eviter_la_fenetre_la_entame_quand_meme() -> None:
    # Libre seulement de 12:00 à 13:30 : le cours n'a pas d'autre place que la fenêtre, il y est placé
    # (13:00-14:00 reste libre pour la pause) plutôt que d'être refusé.
    res = do_generation(
        [cours(1, duree=1.0)], [SALLE], _libre_seulement_le_lundi("12:00", "13:30"), [], {}
    )

    assert len(res["events"]) == 1
