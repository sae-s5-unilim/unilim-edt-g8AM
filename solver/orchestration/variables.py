"""
Variables de décision : pour chaque cours à placer, un booléen par départ possible (jour, créneau,
salle). Un départ que les contraintes strictes interdisent n'a pas de variable du tout.
"""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any

from models.cours import Cours
from models.enseignant import Enseignant
from models.jours import Jour
from models.salle import Salle
from orchestration.grille import (
    CRANEAUX_COUNT,
    FIN_SAMEDI,
    HORAIRE_TO_INDEX,
    creneaux,
    duree_en_creneaux,
    garde_une_pause,
    jours,
    normalize_time,
)
from orchestration.indisponibilites import Indisponibilites
from orchestration.modele import CoursFixe, ModeleEdt, Occupation
from orchestration.options import Options
from orchestration.preferences import collecter_penalites
from planning.autonomie import est_autonomie_de_secours, peut_etre_en_autonomie
from salles.jumelage import (
    contraindre_jumelage,
    creneau_jumelable,
    motif_aucun_creneau_commun,
    motif_jumelage_impossible,
    nb_salles_demandees,
    salles_eligibles,
)
from salles.optimisation import (
    NB_SALLES_REPARTITION_EVALUATION,
    est_un_amphi,
    manque_capacite_examen,
    salle_autorisee_pour_cours,
    surplus_capacite_salle,
)


def creer_variables(
    modele: ModeleEdt, salles: list[Salle], indispos: Indisponibilites, options: Options
) -> None:
    """Met de côté les cours déjà placés et crée les départs possibles des autres."""
    print("Création des variables...")
    for id_cours, cours_item in enumerate(modele.cours):
        # Si le cours a déjà un jour et une heure de début, il est déjà placé
        if cours_item.id_jour is not None and cours_item.heure_debut is not None:
            # Normaliser le format de l'heure (enlever les secondes si présentes)
            heure_debut = normalize_time(cours_item.heure_debut)
            modele.fixed_courses.append(
                CoursFixe(id_cours, cours_item, cours_item.id_jour, heure_debut)
            )
            print(
                f"Cours déjà placé: {cours_item.code} - {cours_item.nom_groupe} -> Jour {cours_item.id_jour}, {heure_debut}"
            )
            continue
        _creer_variables_du_cours(modele, id_cours, cours_item, salles, indispos, options)


def configurations_enseignants(cours_item: Cours) -> list[list[Enseignant]]:
    """
    Configurations d'enseignants possibles pour ce cours.
    - S'il a déjà des enseignants assignés : [cours_item.enseignants], plus [] (autonomie, en repli)
      si son enseignement l'autorise
    - S'il est en autonomie, ou sans enseignant alors que son enseignement l'autorise : [[]]
    - S'il n'a pas d'enseignant mais des enseignants autorisés : [[e] for e in cours_item.enseignants_possibles]
    - Sinon (sans enseignant et aucun autorisé) : []
    """
    if cours_item.enseignants:
        if peut_etre_en_autonomie(cours_item):
            return [cours_item.enseignants, []]
        return [cours_item.enseignants]
    if cours_item.is_autonomous or peut_etre_en_autonomie(cours_item):
        return [[]]
    if cours_item.enseignants_possibles:
        return [[e] for e in cours_item.enseignants_possibles]
    return []


def _jour_exclu(id_jour: int, jour: Jour, options: Options) -> bool:
    """Samedi interdit par la demande, ou jour férié."""
    return (jour == Jour.SAMEDI and options.constraint_saturday) or id_jour in options.jours_feries


def _departs_possibles(
    ens_config: list[Enseignant],
    duree_creneaux: int,
    indispos: Indisponibilites,
    options: Options,
    pause_indices: set[int],
    pause_creneaux: int,
) -> Iterator[tuple[int, Jour, int, int]]:
    """
    (jour, créneau de début, créneau de fin exclu) compatibles avec le samedi, la pause et les
    enseignants. Du lundi au vendredi, un départ qui ne laisserait à lui seul aucune pause dans la
    fenêtre de l'année est écarté ; la pause avec les autres cours de la journée est une contrainte
    (`contraintes.pause_dejeuner`). Le samedi n'a pas de pause mais ferme à 13:00.
    """
    teacher_codes = [e.code for e in ens_config]

    def depart_valide(id_jour: int, samedi: bool, start_idx: int, end_idx: int) -> bool:
        if not samedi and not garde_une_pause(
            set(range(start_idx, end_idx)), pause_indices, pause_creneaux
        ):
            return False
        return not (
            teacher_codes and indispos.enseignant_bloque(teacher_codes, id_jour, start_idx, end_idx)
        )

    for id_jour, jour in enumerate(jours):
        if _jour_exclu(id_jour, jour, options):
            continue
        samedi = jour == Jour.SAMEDI
        fin_journee = FIN_SAMEDI if samedi else CRANEAUX_COUNT
        for start_idx in range(fin_journee - duree_creneaux + 1):
            end_idx = start_idx + duree_creneaux
            if depart_valide(id_jour, samedi, start_idx, end_idx):
                yield id_jour, jour, start_idx, end_idx


@dataclass(frozen=True)
class _PlacementCours:
    """Un cours à placer et les salles entre lesquelles le solveur peut choisir à chaque départ."""

    modele: ModeleEdt
    id_cours: int
    cours: Cours
    salles: list[Salle]
    indispos: Indisponibilites
    options: Options
    nb_salles: int
    salles_jumelables: list[Salle]
    # Évaluation qui peut être répartie sur deux salles, et les salles de cette répartition
    repartir: bool
    salles_repartition: list[Salle]

    def proposer(
        self, ens_config: list[Enseignant], id_jour: int, jour: Jour, start_idx: int, end_idx: int
    ) -> None:
        """Crée les variables d'un départ possible, pour cette équipe d'enseignants."""
        slot_range = range(start_idx, end_idx)
        depart = (id_jour, jour, start_idx, slot_range, self.indispos, self.options)
        if self.nb_salles > 1 and not _variables_jumelage(
            self.modele, self.id_cours, self.cours, ens_config, self.salles_jumelables, *depart
        ):
            # Pas assez de salles libres ensemble : ce départ n'est pas proposé, même en une salle.
            return
        # Option mono-salle (1 seule salle) :
        # Toujours proposée si une salle seule disponible suffit à elle-même pour accueillir
        # l'effectif. Elle n'a aucune pénalité de jumelage, donc CP-SAT la choisira en priorité
        # absolue face au jumelage si elle est libre.
        _variables_une_salle(
            self.modele, self.id_cours, self.cours, ens_config, self.salles, *depart
        )
        if self.repartir:
            _variables_jumelage(
                self.modele,
                self.id_cours,
                self.cours,
                ens_config,
                self.salles_repartition,
                *depart,
                repartition_evaluation=True,
            )


def _creer_variables_du_cours(
    modele: ModeleEdt,
    id_cours: int,
    cours_item: Cours,
    salles: list[Salle],
    indispos: Indisponibilites,
    options: Options,
) -> None:
    duree_creneaux = duree_en_creneaux(cours_item.duree)
    if duree_creneaux <= 0:
        return

    configs = configurations_enseignants(cours_item)
    if not configs:
        return

    nb_salles = nb_salles_demandees(cours_item)
    salles_jumelables: list[Salle] = []
    if nb_salles > 1:
        salles_jumelables = salles_eligibles(cours_item, salles, options.constraint_required_room)
        motif = motif_jumelage_impossible(
            cours_item,
            salles_jumelables,
            options.constraint_room_too_small,
            options.constraint_room_too_small_pc,
        )
        if motif:
            modele.jumelage_motifs[id_cours] = motif
            return

    # Une évaluation à une seule salle peut aussi être répartie sur deux salles, quand aucune ne la
    # loge seule en condition examen : option proposée à côté de la salle seule, et choisie
    # par le solveur seulement si elle coûte moins que les places manquantes.
    repartir = cours_item.est_evaluation and nb_salles == 1
    placement = _PlacementCours(
        modele,
        id_cours,
        cours_item,
        salles,
        indispos,
        options,
        nb_salles,
        salles_jumelables,
        repartir,
        salles_eligibles(cours_item, salles, options.constraint_required_room) if repartir else [],
    )

    # Au moins un créneau compatible avec l'enseignant et la pause : sert à distinguer un échec
    # dû au jumelage d'un échec dû à autre chose (laissé aux diagnostics habituels).
    creneau_ouvert = False
    for ens_config in configs:
        for depart in _departs_possibles(
            ens_config,
            duree_creneaux,
            indispos,
            options,
            modele.pause_indices,
            modele.pause_creneaux,
        ):
            creneau_ouvert = True
            placement.proposer(ens_config, *depart)

    if nb_salles > 1 and creneau_ouvert and not modele.course_assignments[id_cours]:
        # Des créneaux convenaient à l'enseignant, mais jamais avec N salles libres ensemble.
        modele.jumelage_motifs[id_cours] = motif_aucun_creneau_commun(cours_item)


def _enregistrer_occupation(
    modele: ModeleEdt,
    var: object,
    cours_item: Cours,
    ens_config: list[Enseignant],
    id_cours: int,
    id_jour: int,
    start_idx: int,
    slot_range: range,
    indispos: Indisponibilites,
    options: Options,
) -> None:
    """Enseignants, public et préférences d'un départ possible : tout sauf la ou les salles."""
    teacher_codes = [e.code for e in ens_config]
    modele.occuper_enseignants(var, id_jour, teacher_codes, slot_range)
    for e in ens_config:
        modele.enregistrer_variable_enseignant(e, id_cours, id_jour, var)
    if teacher_codes and indispos.enseignant_evite(
        teacher_codes, id_jour, start_idx, slot_range.stop
    ):
        modele.penalites.indispo_souhaitee.append(var)
    nb_pref = (
        indispos.creneaux_preferes_enseignant(teacher_codes, id_jour, start_idx, slot_range.stop)
        if teacher_codes
        else 0
    )
    if nb_pref > 0:
        modele.penalites.creneau_prefere_enseignant.append(nb_pref * var)
    if est_autonomie_de_secours(cours_item, ens_config):
        modele.penalites.autonomie.append(var)
    modele.occuper_groupes(var, id_jour, modele.publics[id_cours], slot_range)
    collecter_penalites(modele.penalites, var, cours_item, id_jour, start_idx, slot_range, options)
    if jours[id_jour] != Jour.SAMEDI:
        dans_la_pause = sum(1 for t in slot_range if t in modele.pause_habituelle)
        if dans_la_pause:
            modele.penalites.pause_entamee.append(dans_la_pause * var)


def _variables_jumelage(
    modele: ModeleEdt,
    id_cours: int,
    cours_item: Cours,
    ens_config: list[Enseignant],
    salles_jumelables: list[Salle],
    id_jour: int,
    jour: Jour,
    start_idx: int,
    slot_range: range,
    indispos: Indisponibilites,
    options: Options,
    repartition_evaluation: bool = False,
) -> bool:
    """
    Cours jumelé : un départ, puis N salles choisies parmi celles libres à ce créneau.
    Renvoie False quand les salles libres ne suffisent pas : le départ est alors abandonné.

    `repartition_evaluation` : une évaluation qui ne demande qu'une salle, répartie sur
    NB_SALLES_REPARTITION_EVALUATION salles quand aucune ne la loge seule en condition examen.
    Les capacités examen réunies doivent suffire, quelles que soient les options, et la
    répartition coûte POIDS_REPARTITION_EVALUATION au lieu de la pénalité de jumelage.
    """
    n = NB_SALLES_REPARTITION_EVALUATION if repartition_evaluation else None
    capacite_active = repartition_evaluation or options.constraint_room_too_small
    end_idx = slot_range.stop
    salles_libres = [
        s
        for s in salles_jumelables
        if salle_autorisee_pour_cours(cours_item, s)
        and not indispos.salle_indisponible(s.numero, id_jour, start_idx, end_idx)
    ]
    if not creneau_jumelable(
        cours_item,
        salles_libres,
        capacite_active,
        options.constraint_room_too_small_pc,
        n,
        pour_examen=repartition_evaluation,
    ):
        return False

    model = modele.model
    horaire = creneaux[start_idx]
    ens_tag = f"_{'_'.join(e.code for e in ens_config)}" if ens_config else ""
    depart = model.NewBoolVar(
        f"{cours_item.code}_{cours_item.nom_groupe}_{jour}_{horaire}_jumele{ens_tag}"
    )
    salles_choisies = [
        (
            s,
            model.NewBoolVar(
                f"{cours_item.code}_{cours_item.nom_groupe}_{jour}_{horaire}_{s.numero}{ens_tag}"
            ),
        )
        for s in salles_libres
    ]
    contraindre_jumelage(
        model,
        depart,
        salles_choisies,
        cours_item,
        capacite_active,
        options.constraint_room_too_small_pc,
        n,
        pour_examen=repartition_evaluation,
    )
    modele.jumelage_vars[(id_cours, id_jour, start_idx, tuple(ens_config))] = (
        depart,
        salles_choisies,
    )
    modele.ajouter_depart(id_cours, id_jour, start_idx, depart)
    if repartition_evaluation:
        modele.penalites.repartition_evaluation.append(depart)
    else:
        modele.penalites.jumelage.append(depart)
    # Minimiser le surplus de capacité cumulée des salles jumelées ; capacité examen pour une
    # évaluation. Le manque de capacité examen n'est pas mesuré ici : une évaluation
    # répartie doit déjà loger tout le monde en condition examen, et une évaluation dont
    # l'enseignement demande plusieurs salles est un cas rare.
    capacite_salle = (
        (lambda s: s.capacite_examen) if cours_item.est_evaluation else (lambda s: s.capacite)
    )
    modele.penalites.surplus_capacite.append(
        sum(capacite_salle(s) * var_salle for s, var_salle in salles_choisies)
        - cours_item.effectif * depart
    )
    for s, var_salle in salles_choisies:
        if est_un_amphi(s):
            modele.penalites.amphi.append(var_salle)

    for s, var_salle in salles_choisies:
        modele.occuper_salle(var_salle, id_jour, s.numero, slot_range)
        if indispos.salle_evitee(s.numero, id_jour, start_idx, end_idx):
            modele.penalites.indispo_souhaitee.append(var_salle)

    _enregistrer_occupation(
        modele,
        depart,
        cours_item,
        ens_config,
        id_cours,
        id_jour,
        start_idx,
        slot_range,
        indispos,
        options,
    )
    return True


def _salle_convient(cours_item: Cours, salle: Salle, options: Options) -> bool:
    """Contraintes strictes sur la salle d'un cours en une seule salle (hors indisponibilités)."""
    effectif = cours_item.effectif
    required_rooms = set(cours_item.salles_requises_str or [])
    # Contrainte stricte : les amphis sont strictement réservés aux promotions complètes
    if not salle_autorisee_pour_cours(cours_item, salle):
        return False
    if options.constraint_room_too_small and effectif > salle.capacite:
        return False
    if options.constraint_required_room and required_rooms and salle.numero not in required_rooms:
        return False
    return not (
        options.constraint_room_too_small_pc
        and cours_item.ordinateurs_requis
        and salle.ordinateurs < effectif / 2
    )


def _penaliser_salle(modele: ModeleEdt, cours_item: Cours, salle: Salle, var: Any) -> None:
    """Pénalités propres au choix de la salle : places en trop ou manquantes, amphi."""
    # Optimisation de la taille : pénaliser le surplus de places pour loger les petits
    # groupes dans les plus petites salles adaptées selon le nombre de places. En condition
    # examen pour une évaluation : capacité examen plutôt que normale, et préférer une
    # salle dont la capacité examen suffit, sans jamais le refuser.
    surplus = surplus_capacite_salle(cours_item, salle, pour_examen=cours_item.est_evaluation)
    if surplus > 0:
        modele.penalites.surplus_capacite.append(surplus * var)
    if cours_item.est_evaluation:
        manque = manque_capacite_examen(cours_item, salle)
        if manque > 0:
            modele.penalites.capacite_examen_insuffisante.append(manque * var)

    # Prioriser avant tout les salles non-amphis : pénaliser l'utilisation d'un amphi
    if est_un_amphi(salle):
        modele.penalites.amphi.append(var)


def _variables_une_salle(
    modele: ModeleEdt,
    id_cours: int,
    cours_item: Cours,
    ens_config: list[Enseignant],
    salles: list[Salle],
    id_jour: int,
    jour: Jour,
    start_idx: int,
    slot_range: range,
    indispos: Indisponibilites,
    options: Options,
) -> None:
    horaire = creneaux[start_idx]
    ens_tag = f"_{'_'.join(e.code for e in ens_config)}" if ens_config else ""
    for salle in salles:
        if not _salle_convient(cours_item, salle, options):
            continue
        if indispos.salle_indisponible(salle.numero, id_jour, start_idx, slot_range.stop):
            continue

        var = modele.model.NewBoolVar(
            f"{cours_item.code}_{cours_item.nom_groupe}_{jour}_{horaire}_{salle.numero}{ens_tag}"
        )
        modele.start_vars[(id_cours, id_jour, start_idx, salle.numero, tuple(ens_config))] = var
        modele.ajouter_depart(id_cours, id_jour, start_idx, var)
        _penaliser_salle(modele, cours_item, salle, var)

        modele.occuper_salle(var, id_jour, salle.numero, slot_range)
        if indispos.salle_evitee(salle.numero, id_jour, start_idx, slot_range.stop):
            modele.penalites.indispo_souhaitee.append(var)
        _enregistrer_occupation(
            modele,
            var,
            cours_item,
            ens_config,
            id_cours,
            id_jour,
            start_idx,
            slot_range,
            indispos,
            options,
        )


class _Bloqueur:
    """
    Bloque les places prises par les cours déjà placés, chacune une seule fois : bloquée deux fois,
    « au plus un cours par créneau » deviendrait impossible à respecter.
    """

    def __init__(self, modele: ModeleEdt) -> None:
        self.modele = modele
        self.deja_bloques: set[tuple[str, Any, int]] = set()

    def bloquer(self, nom: str, occupation: Occupation, cle: Any, slot_range: range) -> None:
        for slot in slot_range:
            if (nom, cle, slot) in self.deja_bloques:
                continue
            self.deja_bloques.add((nom, cle, slot))
            # Une constante à 1 : la place est prise, aucun autre cours ne peut la réclamer.
            occupation[cle][slot].append(self.modele.model.NewConstant(1))

    def bloquer_cours(self, fixed: CoursFixe) -> None:
        modele = self.modele
        c = fixed.cours
        for e in c.enseignants:
            modele.all_teachers[e.id] = e
        start_idx = HORAIRE_TO_INDEX.get(fixed.heure_debut)
        if start_idx is None:
            print(f"Erreur: Créneau {fixed.heure_debut} non trouvé pour cours fixé {c.code}")
            return

        end_idx = start_idx + duree_en_creneaux(c.duree)
        slot_range = range(start_idx, min(end_idx, CRANEAUX_COUNT))
        for teacher_code in c.code_enseignants or []:
            self.bloquer(
                "enseignant", modele.teacher_time_usage, (teacher_code, fixed.id_jour), slot_range
            )
        for groupe in modele.publics[fixed.id_cours]:
            self.bloquer("groupe", modele.group_time_usage, (groupe, fixed.id_jour), slot_range)
        for salle in c.salles_requises or []:
            self.bloquer("salle", modele.room_time_usage, (fixed.id_jour, salle.numero), slot_range)


def bloquer_cours_fixes(modele: ModeleEdt) -> None:
    """
    Les cours déjà placés occupent leurs enseignants, leur public et leurs salles.

    Deux cours figés peuvent tomber au même moment : c'est un choix fait à la main, que le solveur
    ne remet pas en cause. Chaque créneau pris n'est donc bloqué qu'une fois ; bloqué deux fois, il
    rendrait « au plus un cours par créneau » impossible à respecter et aucune solution n'existerait.
    """
    bloqueur = _Bloqueur(modele)
    for fixed in modele.fixed_courses:
        bloqueur.bloquer_cours(fixed)
