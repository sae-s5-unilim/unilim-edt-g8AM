"""Quels cours gardent leur place pendant une génération."""

from __future__ import annotations

from planning.verrouillage import reste_en_place


def test_un_cours_verrouille_reste_en_place_meme_quand_on_repart_de_zero() -> None:
    assert reste_en_place(est_pose=True, est_verrouille=True, conserver_les_cours_places=False)


def test_un_cours_non_verrouille_est_replace_quand_on_repart_de_zero() -> None:
    assert not reste_en_place(est_pose=True, est_verrouille=False, conserver_les_cours_places=False)


def test_completer_l_existant_garde_tous_les_cours_poses() -> None:
    assert reste_en_place(est_pose=True, est_verrouille=False, conserver_les_cours_places=True)


def test_un_cours_en_attente_n_a_pas_de_place_a_garder() -> None:
    assert not reste_en_place(est_pose=False, est_verrouille=True, conserver_les_cours_places=True)
