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
    resultat = resolve_constraints({"USE_CONSTRAINT_INDISPO_TEACHERS": False, "USE_PREF_CM_MORNING": True})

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
        for identifiant, valeur in re.findall(r"id: '(USE_\w+)',.*?enabled: (true|false)", source, re.S)
    }
    assert attendu, "aucune contrainte lue dans generation.ts"
    assert DEFAULT_CONSTRAINTS == attendu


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
