import type {
  GenerationCheck,
  GenerationCheckMissingSlot,
  GenerationCheckPromotion,
} from '@unilim-edt/shared';

/** « 210 » -> « 3 h 30 », « 120 » -> « 2 h », « 30 » -> « 30 min ». */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

export interface MissingSlotsOfWeek {
  weekName: string;
  slots: GenerationCheckMissingSlot[];
}

/** Les créneaux manquants regroupés par semaine, dans l'ordre où l'API les renvoie. */
export function missingSlotsByWeek(check: GenerationCheck): MissingSlotsOfWeek[] {
  const byWeek = new Map<number, MissingSlotsOfWeek>();
  for (const slot of check.missingSlots) {
    const week = byWeek.get(slot.weekId) ?? { weekName: slot.weekName, slots: [] };
    week.slots.push(slot);
    byWeek.set(slot.weekId, week);
  }
  return [...byWeek.values()];
}

/** Les promotions dont les groupes n'ont pas le même volume horaire. */
export function unbalancedPromotions(check: GenerationCheck): GenerationCheckPromotion[] {
  return check.promotions.filter((promotion) => !promotion.isBalanced);
}
