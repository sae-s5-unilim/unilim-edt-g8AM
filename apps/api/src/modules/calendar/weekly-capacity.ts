import { dureeReservee } from '@unilim-edt/shared';

/**
 * Capacité horaire d'une semaine dans le calendrier prévisionnel : un sous-groupe ne peut pas
 * avoir plus d'heures prévues que ce qui tient dans la semaine (`weeklyCapacityMinutes`).
 *
 * Fonction pure : le service lit la semaine en base, ce fichier ne fait que compter.
 */

/** Ce qui compte d'un créneau pour la capacité : sa durée, sa nature et son public. */
export interface CapacitySlot {
  durationMinutes: number;
  isNeutralized: boolean;
  isEvaluation: boolean;
  isExtraTimeIncluded: boolean;
  extraTimeMinutes: number | null;
  promotionId: number | null;
  groupId: number | null;
  subgroupId: number | null;
}

/** Une promotion, ses groupes et sous-groupes **non archivés** (filtrés par l'appelant). */
export interface CapacityPromotion {
  id: number;
  name: string;
  groups: { id: number; name: string; subgroups: { id: number; name: string }[] }[];
}

/** Le public d'un créneau, tel qu'il est saisi : un seul des trois identifiants est rempli. */
export interface CapacityAudience {
  promotionId: number | null;
  groupId: number | null;
  subgroupId: number | null;
}

/**
 * Un public dont on contrôle les heures : un sous-groupe actif en temps normal. Un groupe sans
 * sous-groupe actif est contrôlé lui-même, et une promotion sans groupe actif aussi : leurs
 * étudiants suivent bien ces cours, il n'y a simplement pas de niveau plus fin.
 */
interface CapacityUnit {
  label: string;
  promotionId: number;
  groupId: number | null;
  subgroupId: number | null;
}

/** Un public qui dépasse la capacité de la semaine. */
export interface CapacityOverload {
  label: string;
  plannedMinutes: number;
  capacityMinutes: number;
}

/** Les publics les plus fins de chaque promotion, ceux dont on compte les heures. */
function unitsOf(promotions: CapacityPromotion[]): CapacityUnit[] {
  const units: CapacityUnit[] = [];
  for (const promotion of promotions) {
    if (promotion.groups.length === 0) {
      units.push({
        label: `la promotion ${promotion.name}`,
        promotionId: promotion.id,
        groupId: null,
        subgroupId: null,
      });
      continue;
    }
    for (const group of promotion.groups) {
      if (group.subgroups.length === 0) {
        units.push({
          label: `le groupe ${group.name} (${promotion.name})`,
          promotionId: promotion.id,
          groupId: group.id,
          subgroupId: null,
        });
        continue;
      }
      for (const subgroup of group.subgroups) {
        units.push({
          label: `le sous-groupe ${subgroup.name} du groupe ${group.name} (${promotion.name})`,
          promotionId: promotion.id,
          groupId: group.id,
          subgroupId: subgroup.id,
        });
      }
    }
  }
  return units;
}

/** Vrai si les étudiants de `unit` suivent les cours destinés à `audience`. */
function follows(unit: CapacityUnit, audience: CapacityAudience): boolean {
  if (audience.subgroupId !== null) {
    return unit.subgroupId === audience.subgroupId;
  }
  if (audience.groupId !== null) {
    return unit.groupId === audience.groupId;
  }
  return audience.promotionId !== null && unit.promotionId === audience.promotionId;
}

/**
 * Minutes que compte un créneau : rien s'il est neutralisé, sa durée réservée sinon (tiers temps
 * ajouté compris pour une évaluation).
 */
export function countedMinutes(slot: CapacitySlot): number {
  return slot.isNeutralized ? 0 : dureeReservee(slot.durationMinutes, slot);
}

/**
 * Premier public qui dépasse la capacité de la semaine, ou `null` si tout tient.
 *
 * - `slots` : tous les créneaux de la semaine, **dans l'état après l'écriture** (créneau ajouté,
 *   modifié ou fichier importé) ;
 * - `concerned` : si fourni, seuls les publics qui suivent ce créneau sont contrôlés, pour ne pas
 *   refuser un ajout à cause d'un autre public déjà trop chargé. Sans lui, tous les publics le sont.
 *
 * Un créneau d'un groupe ou sous-groupe archivé ne compte pour aucun public : seuls les publics
 * présents dans `promotions` (non archivés) sont comptés.
 */
export function findWeeklyOverload(
  promotions: CapacityPromotion[],
  slots: CapacitySlot[],
  capacityMinutes: number,
  concerned?: CapacityAudience,
): CapacityOverload | null {
  for (const unit of unitsOf(promotions)) {
    if (concerned !== undefined && !follows(unit, concerned)) {
      continue;
    }
    const plannedMinutes = slots
      .filter((slot) => follows(unit, slot))
      .reduce((total, slot) => total + countedMinutes(slot), 0);
    if (plannedMinutes > capacityMinutes) {
      return { label: unit.label, plannedMinutes, capacityMinutes };
    }
  }
  return null;
}

/**
 * Choix des créneaux d'un import pour une semaine : en partant des créneaux qui restent (`kept`),
 * ajoute ceux de `candidates` dans leur ordre. Un créneau qui ferait dépasser la capacité à l'un
 * des publics qui le suivent est écarté (avec le dépassement) ; les suivants sont quand même
 * essayés, un créneau plus court peut tenir.
 */
export function selectSlotsWithinCapacity<
  T extends {
    durationMinutes: number;
    promotionId?: number | null;
    groupId?: number | null;
    subgroupId?: number | null;
  },
>(
  promotions: CapacityPromotion[],
  kept: CapacitySlot[],
  candidates: T[],
  capacityMinutes: number,
): { accepted: T[]; skipped: { slot: T; overload: CapacityOverload }[] } {
  const counted = [...kept];
  const accepted: T[] = [];
  const skipped: { slot: T; overload: CapacityOverload }[] = [];
  for (const candidate of candidates) {
    const asCapacitySlot: CapacitySlot = {
      durationMinutes: candidate.durationMinutes,
      isNeutralized: false,
      isEvaluation: false,
      isExtraTimeIncluded: true,
      extraTimeMinutes: null,
      promotionId: candidate.promotionId ?? null,
      groupId: candidate.groupId ?? null,
      subgroupId: candidate.subgroupId ?? null,
    };
    const overload = findWeeklyOverload(
      promotions,
      [...counted, asCapacitySlot],
      capacityMinutes,
      asCapacitySlot,
    );
    if (overload) {
      skipped.push({ slot: candidate, overload });
    } else {
      counted.push(asCapacitySlot);
      accepted.push(candidate);
    }
  }
  return { accepted, skipped };
}

/** « 57 h 30 », « 58 h », « 45 min ». */
export function formatHours(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

/** Message de refus, en français, qui nomme le public et les deux durées. */
export function overloadMessage(overload: CapacityOverload): string {
  const label = overload.label.charAt(0).toUpperCase() + overload.label.slice(1);
  return (
    `${label} aurait ${formatHours(overload.plannedMinutes)} de cours prévus cette semaine, ` +
    `au-delà du maximum de ${formatHours(overload.capacityMinutes)}.`
  );
}
