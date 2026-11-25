"""
Socle commun de la stabilité des salles, pour un enseignant (`stabilite_enseignant.py`) comme pour un
groupe (`stabilite_groupe.py`) : seule change l'« entité » suivie (identifiant d'enseignant ou nom de
groupe) et la façon de la nommer dans les variables et les messages.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable, Container, Hashable, Iterable, Sequence
from dataclasses import dataclass
from itertools import pairwise
from typing import Any

from ortools.sat.python import cp_model

from models.cours import Cours
from models.enseignant import Enseignant
from models.salle import Salle
from orchestration.grille import CRANEAUX_COUNT, HORAIRE_TO_INDEX, duree_en_creneaux, jours
from orchestration.modele import ModeleEdt

# (entité, jour, créneau, numéro de salle) -> variables qui y placent l'entité
Presence = defaultdict[tuple[Hashable, int, int, str], list[Any]]

# Les entités suivies dans un cours (enseignant : ses enseignants retenus ; groupe : ses groupes)
EntitesDuCours = Callable[[Cours, Sequence[Enseignant]], Iterable[Hashable]]


def _ajouter(
    presence: Presence,
    entites: Iterable[Hashable],
    id_jour: int,
    creneaux_du_cours: range,
    salle_numero: str,
    nouvelle_var: Callable[[], Any],
) -> None:
    """
    Note la présence possible des entités dans la salle, à chaque créneau du cours. `nouvelle_var`
    est appelée à chaque créneau : la variable de départ, ou une constante neuve pour un cours fixé.
    """
    for entite in entites:
        for s in creneaux_du_cours:
            presence[(entite, id_jour, s, salle_numero)].append(nouvelle_var())


def _creneaux_du_cours(c: Cours, start_idx: int) -> range:
    return range(start_idx, start_idx + duree_en_creneaux(c.duree))


def presence_par_salle(modele: ModeleEdt, entites: EntitesDuCours) -> Presence:
    """Où chaque entité peut se trouver, créneau par créneau : cours à placer et cours déjà placés."""
    presence: Presence = defaultdict(list)

    # 1. Variables de cours à une salle
    for (id_cours, id_jour, start_idx, salle_numero, ens_tuple), var in modele.start_vars.items():
        c = modele.cours[id_cours]
        _ajouter(
            presence,
            entites(c, ens_tuple),
            id_jour,
            _creneaux_du_cours(c, start_idx),
            salle_numero,
            lambda v=var: v,
        )

    # 2. Variables de cours jumelés
    for (id_cours, id_jour, start_idx, ens_tuple), (
        _depart,
        salles_choisies,
    ) in modele.jumelage_vars.items():
        c = modele.cours[id_cours]
        for salle, var_salle in salles_choisies:
            _ajouter(
                presence,
                entites(c, ens_tuple),
                id_jour,
                _creneaux_du_cours(c, start_idx),
                salle.numero,
                lambda v=var_salle: v,
            )

    # 3. Cours fixés (déjà placés dans la grille) : une constante à 1 par place occupée
    for fixed in modele.fixed_courses:
        start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
        if start_idx is None:
            continue
        for entite in entites(fixed.cours, fixed.cours.enseignants):
            for salle in fixed.cours.salles_requises or []:
                _ajouter(
                    presence,
                    [entite],
                    fixed.id_jour,
                    _creneaux_du_cours(fixed.cours, start_idx),
                    salle.numero,
                    lambda: modele.model.NewConstant(1),
                )
    return presence


def _salles_par_creneau(presence: Presence) -> defaultdict[tuple[Hashable, int, int], set[str]]:
    """(entité, jour, créneau) -> salles où l'entité peut se trouver."""
    salles: defaultdict[tuple[Hashable, int, int], set[str]] = defaultdict(set)
    for (entite, id_jour, s, salle_numero), vars_list in presence.items():
        if vars_list:
            salles[(entite, id_jour, s)].add(salle_numero)
    return salles


@dataclass(frozen=True)
class _Transition:
    """Le passage du créneau `s` au créneau `s + 1` pour une entité, un jour donné."""

    modele: ModeleEdt
    presence: Presence
    prefixe: str
    entite: Hashable
    id_jour: int
    s: int

    def nom(self, quoi: str, decalage: int = 0, suffixe: str = "") -> str:
        return f"{self.prefixe}_{quoi}_{self.entite}_{self.id_jour}_{self.s + decalage}{suffixe}"

    def vars_en(self, decalage: int, salle: str) -> list[Any]:
        return self.presence[(self.entite, self.id_jour, self.s + decalage, salle)]

    def active(self, decalage: int, salles: set[str]) -> cp_model.IntVar:
        """Vaut 1 si l'entité a cours au créneau, dans l'une de ces salles."""
        model = self.modele.model
        var = model.NewBoolVar(self.nom("act", decalage))
        model.AddMaxEquality(var, [v for r in salles for v in self.vars_en(decalage, r)])
        return var

    def consecutifs(self, salles_s: set[str], salles_s1: set[str]) -> cp_model.IntVar:
        """Vaut 1 si l'entité a cours aux deux créneaux."""
        model = self.modele.model
        active_s = self.active(0, salles_s)
        active_s1 = self.active(1, salles_s1)
        consecutive = model.NewBoolVar(self.nom("consec"))
        model.AddBoolAnd([active_s, active_s1]).OnlyEnforceIf(consecutive)
        model.AddBoolOr([active_s.Not(), active_s1.Not()]).OnlyEnforceIf(consecutive.Not())
        return consecutive

    def dans_la_salle(self, salle: str) -> cp_model.IntVar:
        """Vaut 1 si l'entité est dans cette salle aux deux créneaux."""
        model = self.modele.model
        in_r_s = model.NewBoolVar(self.nom("in", 0, f"_{salle}"))
        model.AddMaxEquality(in_r_s, self.vars_en(0, salle))
        in_r_s1 = model.NewBoolVar(self.nom("in", 1, f"_{salle}"))
        model.AddMaxEquality(in_r_s1, self.vars_en(1, salle))
        same_r = model.NewBoolVar(self.nom("same", 0, f"_{salle}"))
        model.AddBoolAnd([in_r_s, in_r_s1]).OnlyEnforceIf(same_r)
        model.AddBoolOr([in_r_s.Not(), in_r_s1.Not()]).OnlyEnforceIf(same_r.Not())
        return same_r

    def meme_salle(self, salles_communes: set[str]) -> Any:
        """Vaut 1 si l'entité reste dans l'une des salles possibles aux deux créneaux."""
        model = self.modele.model
        if not salles_communes:
            return model.NewConstant(0)
        same_room_vars = [self.dans_la_salle(r) for r in salles_communes]
        has_same_room = model.NewBoolVar(self.nom("has_same"))
        model.AddMaxEquality(has_same_room, same_room_vars)
        return has_same_room

    def changement(self, salles_s: set[str], salles_s1: set[str]) -> cp_model.IntVar:
        """1 si l'entité a des cours consécutifs mais change de salle, 0 si elle reste dans la même."""
        model = self.modele.model
        consecutive = self.consecutifs(salles_s, salles_s1)
        has_same_room = self.meme_salle(salles_s.intersection(salles_s1))
        changement = model.NewBoolVar(self.nom("chgt"))
        model.AddBoolAnd([consecutive, has_same_room.Not()]).OnlyEnforceIf(changement)
        model.AddBoolOr([consecutive.Not(), has_same_room]).OnlyEnforceIf(changement.Not())
        return changement


def _suivie(entite: Hashable, concernees: Container[Hashable] | None) -> bool:
    """Sans liste, toutes les entités sont suivies ; sinon, seulement celles de la liste."""
    return concernees is None or entite in concernees


def penaliser_changements_salle(
    modele: ModeleEdt,
    presence: Presence,
    prefixe: str,
    concernees: Container[Hashable] | None = None,
) -> list[cp_model.IntVar]:
    """
    Une variable par paire de créneaux contigus d'une entité : 1 si elle change de salle.
    `concernees` : les seules entités à suivre (toutes sans liste).
    """
    salles_par_creneau = _salles_par_creneau(presence)
    changements: list[cp_model.IntVar] = []
    for (entite, id_jour, s), salles_s in salles_par_creneau.items():
        if not _suivie(entite, concernees) or s + 1 >= CRANEAUX_COUNT:
            continue
        salles_s1 = salles_par_creneau.get((entite, id_jour, s + 1))
        if not salles_s1:
            continue
        transition = _Transition(modele, presence, prefixe, entite, id_jour, s)
        changements.append(transition.changement(salles_s, salles_s1))
    return changements


# --- Bilan après résolution ---

Evenement = dict[str, Any]


@dataclass(frozen=True)
class Redaction:
    """Comment une analyse nomme ce qu'elle suit, dans ses messages."""

    etiquette: str
    # (entité, cours avant, cours après) -> (sujet en début de phrase, complément après « pour »)
    designer: Callable[[Hashable, Cours | None, Cours | None], tuple[str, str]]


def _noms_salles(ids: list[int], salles_by_id: dict[int, str]) -> str:
    return ", ".join(salles_by_id.get(rid, f"#{rid}") for rid in ids) or "sans salle"


def _nom_cours(c: Cours | None, evt: Evenement) -> str:
    return f"{c.code} ({c.nom_groupe})" if c else f"Slot {evt.get('slotId')}"


def _message_transition(
    e1: Evenement,
    e2: Evenement,
    entite: Hashable,
    jour_nom: str,
    cours_by_id: dict[Any, Cours],
    salles_by_id: dict[int, str],
    redaction: Redaction,
) -> tuple[str, bool]:
    """Le message d'une transition entre deux cours consécutifs, et si la salle est conservée."""
    c1 = cours_by_id.get(e1.get("slotId"))
    c2 = cours_by_id.get(e2.get("slotId"))
    c1_nom = _nom_cours(c1, e1)
    c2_nom = _nom_cours(c2, e2)
    r1_ids = e1.get("roomIds", [])
    r2_ids = e2.get("roomIds", [])
    r1_noms = _noms_salles(r1_ids, salles_by_id)
    r2_noms = _noms_salles(r2_ids, salles_by_id)
    sujet, complement = redaction.designer(entite, c1, c2)

    if set(r1_ids) == set(r2_ids) and r1_ids:
        return (
            f"{redaction.etiquette} {sujet} conserve la salle {r1_noms} le {jour_nom} "
            f"entre {c1_nom} ({e1.get('startTime')}-{e1.get('endTime')}) et {c2_nom} ({e2.get('startTime')}-{e2.get('endTime')}).",
            True,
        )
    return (
        f"{redaction.etiquette} Changement de salle pour {complement} le {jour_nom} à {e1.get('endTime')} : "
        f"{r1_noms} ({c1_nom}) -> {r2_noms} ({c2_nom}).",
        False,
    )


def _evenements_par_entite_jour(
    events: list[Evenement],
    cours_by_id: dict[Any, Cours],
    entites_evenement: Callable[[Evenement, Cours | None], Iterable[Hashable]],
) -> defaultdict[tuple[Hashable, int], list[Evenement]]:
    events_by_day: defaultdict[tuple[Hashable, int], list[Evenement]] = defaultdict(list)
    for evt in events:
        day_idx = evt.get("dayIndex")
        if day_idx is None:
            continue
        for entite in entites_evenement(evt, cours_by_id.get(evt.get("slotId"))):
            events_by_day[(entite, day_idx)].append(evt)
    return events_by_day


def _transitions_du_jour(
    evts: list[Evenement],
    entite: Hashable,
    day_idx: int,
    cours_by_id: dict[Any, Cours],
    salles_by_id: dict[int, str],
    redaction: Redaction,
) -> list[tuple[str, bool]]:
    """Les transitions entre cours directement consécutifs d'une entité, un jour donné."""
    # Trier par heure de début
    evts_tries = sorted(evts, key=lambda e: HORAIRE_TO_INDEX.get(e.get("startTime", ""), 0))
    jour_nom = jours[day_idx].value if day_idx < len(jours) else f"Jour {day_idx}"
    return [
        _message_transition(e1, e2, entite, jour_nom, cours_by_id, salles_by_id, redaction)
        for e1, e2 in pairwise(evts_tries)
        if e1.get("endTime") == e2.get("startTime")
    ]


def analyser_changements_salles(
    events: list[Evenement],
    cours: list[Cours],
    salles: list[Salle],
    entites_evenement: Callable[[Evenement, Cours | None], Iterable[Hashable]],
    redaction: Redaction,
    concernees: Container[Hashable] | None = None,
) -> list[str]:
    """
    Parcourt les cours placés et produit un rapport textuel des continuités et des changements de
    salle pour chaque entité ayant des cours consécutifs (parmi `concernees`, s'il y en a).
    """
    messages: list[str] = []
    cours_by_id = {c.id: c for c in cours}
    salles_by_id = {s.id: s.numero for s in salles}
    events_by_day = _evenements_par_entite_jour(events, cours_by_id, entites_evenement)

    nb_conserves = 0
    nb_changes = 0
    for (entite, day_idx), evts in events_by_day.items():
        if not _suivie(entite, concernees) or len(evts) < 2:
            continue
        for msg, conservee in _transitions_du_jour(
            evts, entite, day_idx, cours_by_id, salles_by_id, redaction
        ):
            if conservee:
                nb_conserves += 1
            else:
                nb_changes += 1
            messages.append(msg)
            print(msg)

    if nb_conserves + nb_changes > 0:
        bilan = f"{redaction.etiquette} Bilan best-effort : {nb_conserves}/{nb_conserves + nb_changes} transition(s) maintenue(s) dans la même salle."
        messages.append(bilan)
        print(bilan)

    return messages
