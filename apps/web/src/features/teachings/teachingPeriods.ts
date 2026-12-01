import type { Promotion } from '@/types/models/groups';
import type { Teaching } from '@/types/models/teachings';
import type { SelectOption } from '@/types/models/utils';

/** Mention d'un enseignement sur toute l'année d'une promotion, dans les listes. */
export const WHOLE_YEAR = "Toute l'année";

type PromotionPeriods = Pick<Promotion, 'id' | 'semesters'>;

/**
 * Périodes où un enseignement apparaît : la sienne, ou toutes celles de sa promotion quand il est
 * sur toute l'année (EE1A aux semestres 1 et 2 de BUT1). Aucune s'il n'a ni l'une ni l'autre.
 */
export function teachingPeriodIds(
  teaching: Pick<Teaching, 'period' | 'semester' | 'trimester' | 'promotion_id'>,
  promotions: PromotionPeriods[],
): number[] {
  if (teaching.promotion_id != null) {
    const promotion = promotions.find((p) => p.id === teaching.promotion_id);
    return (promotion?.semesters ?? []).map((s) => s.id).sort((a, b) => a - b);
  }
  const periodId = teaching.period?.id ?? teaching.semester ?? teaching.trimester;
  return periodId == null ? [] : [periodId];
}

/** Valeur, dans la liste « Période » des formulaires, d'une promotion sur toute l'année. */
export const promotionChoice = (promotionId: number): string => `promotion-${promotionId}`;

/** Promotion choisie dans la liste « Période », ou `null` si c'est un semestre. */
export function promotionOfChoice(value: unknown): number | null {
  const match = typeof value === 'string' ? /^promotion-(\d+)$/.exec(value) : null;
  return match ? Number(match[1]) : null;
}

/** Entrées « BUT1 · toute l'année » de la liste « Période », par nom de promotion. */
export function wholeYearOptions(promotions: Pick<Promotion, 'id' | 'name'>[]): SelectOption[] {
  return [...promotions]
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }))
    .map((promotion) => ({
      value: promotionChoice(promotion.id),
      label: `${promotion.name} · toute l'année`,
      group: WHOLE_YEAR,
    }));
}

const PERIODS_GROUP: Record<string, string> = {
  SEMESTER: 'Semestres',
  TRIMESTER: 'Trimestres',
};

/**
 * Liste « Période » des formulaires : les semestres, puis un groupe « Toute l'année » avec une
 * entrée par promotion. Sans promotion, les semestres seuls, sans groupe.
 */
export function withWholeYearOptions(
  periodOptions: SelectOption[],
  periodsType: string,
  promotions: Pick<Promotion, 'id' | 'name'>[],
): SelectOption[] {
  const wholeYear = wholeYearOptions(promotions);
  if (!wholeYear.length) return periodOptions;
  const group = PERIODS_GROUP[periodsType] ?? 'Périodes';
  return [...periodOptions.map((option) => ({ ...option, group })), ...wholeYear];
}

/** Valeur de la liste « Période » pour un enseignement : sa promotion ou sa période. */
export function periodChoiceOf(
  teaching: Pick<Teaching, 'period' | 'promotion_id'>,
): number | string | null {
  if (teaching.promotion_id != null) return promotionChoice(teaching.promotion_id);
  return teaching.period?.id ?? null;
}
