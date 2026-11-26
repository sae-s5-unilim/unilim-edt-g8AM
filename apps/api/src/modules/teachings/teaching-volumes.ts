import type { CourseType } from '../../generated/prisma/client';

/** Heures d'un enseignement déduites de son prévisionnel, par type de cours. */
export interface CalculatedTeachingVolume {
  cm: number;
  td: number;
  tp: number;
}

/** Ce qu'il faut d'un créneau prévisionnel pour compter ses heures. */
export interface SlotForVolume {
  teachingId: number;
  courseType: CourseType;
  durationMinutes: number;
  promotionId: number | null;
  groupId: number | null;
  subgroupId: number | null;
}

const hoursOf = (slot: SlotForVolume): number => slot.durationMinutes / 60;

/** Additionne les heures des créneaux par clé ; les créneaux sans clé sont ignorés. */
function sumHoursBy<Key>(
  slots: SlotForVolume[],
  keyOf: (slot: SlotForVolume) => Key | null,
): Map<Key, number> {
  const totals = new Map<Key, number>();
  for (const slot of slots) {
    const key = keyOf(slot);
    if (key !== null) {
      totals.set(key, (totals.get(key) ?? 0) + hoursOf(slot));
    }
  }
  return totals;
}

const largest = (totals: Map<unknown, number>): number =>
  totals.size > 0 ? Math.max(...totals.values()) : 0;

/**
 * Heures de CM vues par un étudiant : celles de la promotion, plus celles du groupe le mieux
 * servi quand des CM visent un groupe.
 */
export function cmHours(slots: SlotForVolume[]): number {
  const byAudience = sumHoursBy(slots, (slot) => (slot.groupId ? `g_${slot.groupId}` : 'promo'));
  const promoHours = byAudience.get('promo') ?? 0;
  if (byAudience.size === 1 && byAudience.has('promo')) {
    return promoHours;
  }
  let maxGroup = 0;
  for (const [audience, hours] of byAudience) {
    if (audience !== 'promo' && hours > maxGroup) maxGroup = hours;
  }
  return promoHours + (maxGroup || promoHours);
}

/** Heures de TD d'un étudiant : celles de la promotion, plus celles du groupe le mieux servi. */
export function tdHours(slots: SlotForVolume[]): number {
  const promoHours = slots
    .filter((slot) => !slot.groupId)
    .reduce((total, slot) => total + hoursOf(slot), 0);
  return promoHours + largest(sumHoursBy(slots, (slot) => slot.groupId || null));
}

/** Heures de TP d'un étudiant : celles hors sous-groupe, plus celles du sous-groupe le mieux servi. */
export function tpHours(slots: SlotForVolume[]): number {
  const otherHours = slots
    .filter((slot) => !slot.subgroupId)
    .reduce((total, slot) => total + hoursOf(slot), 0);
  return otherHours + largest(sumHoursBy(slots, (slot) => slot.subgroupId || null));
}

/**
 * Volumes horaires de chaque enseignement d'après ses créneaux prévisionnels. Un enseignement sans
 * créneau n'a pas d'entrée : ses volumes restent ceux saisis.
 */
export function calculateSlotVolumes(
  slots: SlotForVolume[],
): Map<number, CalculatedTeachingVolume> {
  const byTeachingAndType = new Map<string, SlotForVolume[]>();
  for (const slot of slots) {
    const key = `${slot.teachingId}:${slot.courseType}`;
    const list = byTeachingAndType.get(key) ?? [];
    list.push(slot);
    byTeachingAndType.set(key, list);
  }
  const slotsOf = (teachingId: number, type: CourseType) =>
    byTeachingAndType.get(`${teachingId}:${type}`) ?? [];

  const volumes = new Map<number, CalculatedTeachingVolume>();
  for (const teachingId of new Set(slots.map((slot) => slot.teachingId))) {
    const cm = slotsOf(teachingId, 'CM');
    const td = slotsOf(teachingId, 'TD');
    const tp = slotsOf(teachingId, 'TP');
    volumes.set(teachingId, {
      cm: cm.length > 0 ? cmHours(cm) : 0,
      td: td.length > 0 ? tdHours(td) : 0,
      tp: tp.length > 0 ? tpHours(tp) : 0,
    });
  }
  return volumes;
}
