"""
Les contraintes d'une demande de génération : une clé absente prend la valeur par défaut de l'écran de
génération (`packages/shared/src/generation.ts`), jamais « désactivée » sans le dire.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from generation import DEFAULT_CONSTRAINTS, do_generation, jours, resolve_constraints
from models.cours import Cours, TypeCours
from models.enseignant import Enseignant
from models.groupe import Groupe
from models.indispo import IndisponibiliteEnseignant
from models.jours import Jour
from models.matiere import Matiere
from models.salle import Salle

SHARED = Path(__file__).resolve().parents[2] / "packages" / "shared" / "src" / "generation.ts"


def test_une_demande_vide_prend_les_valeurs_par_defaut() -> None:
    assert resolve_constraints({}) == DEFAULT_CONSTRAINTS
    assert resolve_constraints(None) == DEFAULT_CONSTRAINTS


def test_une_valeur_explicite_l_emporte_et_le_reste_garde_son_defaut() -> None:
    resultat = resolve_constraints(
        {"USE_CONSTRAINT_INDISPO_TEACHERS": False, "USE_PREF_CM_MORNING": True}
    )

    assert resultat["USE_CONSTRAINT_INDISPO_TEACHERS"] is False
    assert resultat["USE_PREF_CM_MORNING"] is True
    assert resultat["USE_CONSTRAINT_SATURDAY"] is DEFAULT_CONSTRAINTS["USE_CONSTRAINT_SATURDAY"]


def test_une_cle_inconnue_est_ignoree() -> None:
    assert resolve_constraints({"USE_N_IMPORTE_QUOI": True}) == DEFAULT_CONSTRAINTS


def test_les_valeurs_par_defaut_sont_celles_de_l_ecran_de_generation() -> None:
    if not SHARED.exists():
        pytest.skip("packages/shared absent : comparaison impossible.")
    source = SHARED.read_text(encoding="utf-8")
    attendu = {
        identifiant: valeur == "true"
        for identifiant, valeur in re.findall(
            r"id: '(USE_\w+)',.*?enabled: (true|false)", source, re.S
        )
    }
    assert attendu, "aucune contrainte lue dans generation.ts"
    assert attendu == DEFAULT_CONSTRAINTS


def test_une_demande_vide_respecte_quand_meme_les_indisponibilites_et_le_samedi() -> None:
    # Un cours de 2 h ne tient dans aucun créneau libre : lundi-vendredi sont indisponibles jusqu'à
    # 19:00 et le samedi est interdit par défaut. Désactivées silencieusement, ces contraintes
    # laisseraient placer le cours.
    groupe = Groupe(1, "BUT1 G1", 20)
    enseignant = Enseignant(1, "ABC", "Nom", "Prénom")
    cours = Cours(1, Matiere(1, "R101", "Réseaux"), [groupe], TypeCours.TD, [enseignant], 2.0)
    indispos = [
        IndisponibiliteEnseignant(0, "ABC", jour, "08:00", "19:00")
        for jour in jours
        if jour != Jour.SAMEDI
    ]

    resultat = do_generation([cours], [Salle(1, "A101", 30, 0, 30)], indispos, [], constraints={})

    assert resultat["events"] == []


def test_cours_avec_ordinateurs_requis_verifie_capacite_pc() -> None:
    # Effectif de 20 : il faut au moins 10 postes PC (1 PC pour 2 élèves).
    groupe = Groupe(1, "BUT1 G1", 20)
    enseignant = Enseignant(1, "ABC", "Nom", "Prénom")
    matiere = Matiere(1, "R101", "Dév")

    # Salle A101 a 30 places mais seulement 8 ordinateurs (< 20/2).
    # Salle B101 a 30 places et 12 ordinateurs (>= 20/2).
    salle_sans_assez_pc = Salle(1, "A101", 30, 8, 30)
    salle_avec_pc = Salle(2, "B101", 30, 12, 30)

    cours_tp_pc = Cours(
        1, matiere, [groupe], TypeCours.TP, [enseignant], 1.5, ordinateurs_requis=True
    )

    # 1. Avec seulement la salle à 8 PC, le cours avec PC requis ne peut pas être placé
    res1 = do_generation([cours_tp_pc], [salle_sans_assez_pc], [], [])
    assert len(res1["events"]) == 0
    assert any(err.get("code") == "CONSTRAINT_PC_ROOM" for err in res1["errors"])

    # 2. Avec la salle à 12 PC, le cours est placé dans B101 (id 2)
    res2 = do_generation([cours_tp_pc], [salle_sans_assez_pc, salle_avec_pc], [], [])
    assert len(res2["events"]) == 1
    assert res2["events"][0]["roomIds"] == [2]

    # 3. Si ordinateurs_requis=False, le cours peut être placé dans la salle A101 (id 1)
    cours_tp_sans_pc = Cours(
        2, matiere, [groupe], TypeCours.TP, [enseignant], 1.5, ordinateurs_requis=False
    )
    res3 = do_generation([cours_tp_sans_pc], [salle_sans_assez_pc], [], [])
    assert len(res3["events"]) == 1
    assert res3["events"][0]["roomIds"] == [1]

    # 4. Si USE_CONSTRAINT_ROOM_TOO_SMALL_PC est désactivé, le cours peut être placé dans A101
    res4 = do_generation(
        [cours_tp_pc],
        [salle_sans_assez_pc],
        [],
        [],
        constraints={"USE_CONSTRAINT_ROOM_TOO_SMALL_PC": False},
    )
    assert len(res4["events"]) == 1
    assert res4["events"][0]["roomIds"] == [1]
