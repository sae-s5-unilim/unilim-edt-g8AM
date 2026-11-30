"""Répartir les CM sur la semaine : au-delà de la limite d'heures de CM par jour, le solveur
préfère un autre jour, sans jamais renoncer à placer un cours."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from test_generation_baseline import SALLE, cours

from generation import do_generation
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from orchestration.options import Options
from planning.regularite import CreneauxPrecedents, cle_cours


def _cm(id_cours: int, duree: float) -> Cours:
    # Un enseignant par CM : seule la répartition des CM entre en jeu, pas la charge d'un enseignant
    enseignant = Enseignant(50 + id_cours, f"CM{id_cours}", "Nom", "Prénom")
    return cours(id_cours, TypeCours.CM, duree, enseignant)


def _minutes_de_cm_par_jour(res: dict) -> dict[int, int]:
    total: dict[int, int] = defaultdict(int)
    for evenement in res["events"]:
        debut = _minutes(evenement["startTime"])
        total[evenement["dayIndex"]] += _minutes(evenement["endTime"]) - debut
    return dict(total)


def _minutes(heure: str) -> int:
    heures, minutes = heure.split(":")
    return int(heures) * 60 + int(minutes)


def _generer_comme_la_semaine_precedente(
    liste: list[Cours], creneaux: list[tuple], **kwargs: Any
) -> dict:
    # La semaine précédente, tous les CM étaient le lundi : « mêmes créneaux » (poids 1 par cours
    # déplacé) les y ramène, seule la limite de CM par jour peut les en écarter
    precedents: CreneauxPrecedents = {}
    for cours_cm, creneau in zip(liste, creneaux, strict=True):
        cle = cle_cours(cours_cm)
        assert cle is not None
        precedents[cle] = {creneau}
    return do_generation(liste, [SALLE], [], [], {}, creneaux_precedents=precedents, **kwargs)


def test_les_cm_ne_depassent_pas_six_heures_par_jour() -> None:
    # 7 h 30 de CM le lundi la semaine précédente (le dernier finit à 17:30, avant les créneaux tardifs)
    liste = [_cm(1, 2.0), _cm(2, 2.0), _cm(3, 2.0), _cm(4, 1.5)]
    creneaux = [(0, "08:00"), (0, "10:00"), (0, "14:00"), (0, "16:00")]

    res = _generer_comme_la_semaine_precedente(liste, creneaux)

    assert len(res["events"]) == 4
    assert max(_minutes_de_cm_par_jour(res).values()) <= 6 * 60


def test_le_reglage_en_heures_change_la_limite() -> None:
    liste = [_cm(i, 2.0) for i in (1, 2, 3)]
    creneaux = [(0, "08:00"), (0, "10:00"), (0, "14:00")]

    res = _generer_comme_la_semaine_precedente(liste, creneaux, parametres={"cmMaxHoursPerDay": 3})

    assert len(res["events"]) == 3
    assert max(_minutes_de_cm_par_jour(res).values()) <= 3 * 60


def _lundi_seulement(enseignant: Enseignant, id_base: int) -> list[IndisponibiliteEnseignant]:
    autres_jours = [Jour.MARDI, Jour.MERCREDI, Jour.JEUDI, Jour.VENDREDI, Jour.SAMEDI]
    return [
        IndisponibiliteEnseignant(id_base + i, enseignant.code, jour, "08:00", "19:30")
        for i, jour in enumerate(autres_jours)
    ]


def test_depasse_la_limite_quand_aucun_autre_jour_n_est_possible() -> None:
    # Deux CM de 4 h, enseignants libres le lundi seulement : 8 h de CM ce jour-là, mais placés
    premier, second = _cm(1, 4.0), _cm(2, 4.0)
    indispos = _lundi_seulement(premier.enseignants[0], 0) + _lundi_seulement(
        second.enseignants[0], 10
    )

    res = do_generation([premier, second], [SALLE], indispos, [], {})

    assert len(res["events"]) == 2
    assert _minutes_de_cm_par_jour(res) == {0: 8 * 60}


def test_les_td_ne_comptent_pas_dans_les_heures_de_cm() -> None:
    td = [
        cours(i, TypeCours.TD, 3.0, Enseignant(60 + i, f"TD{i}", "Nom", "Prénom"))
        for i in (1, 2, 3)
    ]
    indispos = [
        i for cours_td in td for i in _lundi_seulement(cours_td.enseignants[0], cours_td.id * 10)
    ]

    res = do_generation(td, [SALLE], indispos, [], {})

    # Trois TD de 3 h le même jour sont placés : la limite ne vise que les CM
    assert len(res["events"]) == 3


def test_le_reglage_par_defaut_est_de_six_heures() -> None:
    assert Options.depuis_demande(None).cm_max_creneaux_par_jour == 12
    assert (
        Options.depuis_demande(None, parametres={"cmMaxHoursPerDay": 4.5}).cm_max_creneaux_par_jour
        == 9
    )
    # Absent, négatif ou non numérique : la valeur par défaut
    for invalide in (None, 0, -2, "6"):
        assert (
            Options.depuis_demande(
                None, parametres={"cmMaxHoursPerDay": invalide}
            ).cm_max_creneaux_par_jour
            == 12
        )


def test_repartit_plusieurs_cm_d_une_meme_ressource_sur_des_jours_differents() -> None:
    # Deux CM de 1 h de la même ressource (sous la limite globale de 6 h) : placés sur deux jours différents
    premier, second = _cm(1, 1.0), _cm(2, 1.0)
    assert premier.matiere.code == second.matiere.code

    res = do_generation(
        [premier, second],
        [SALLE],
        [],
        [],
        constraints={
            "USE_CONSTRAINT_SATURDAY": True,
            "USE_PREF_CM_DAILY_LIMIT": True,
            "USE_PREF_TEACHER_FEW_DAYS": False,
            "USE_PREF_GROUP_COURSES": False,
        },
    )

    assert len(res["events"]) == 2
    jours_cm = {evt["dayIndex"] for evt in res["events"]}
    assert len(jours_cm) == 2
