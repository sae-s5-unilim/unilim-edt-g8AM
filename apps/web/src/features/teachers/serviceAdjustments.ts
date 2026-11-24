import {
  createServiceAdjustmentSchema,
  dueHoursOf,
  type CreateServiceAdjustment,
  type ServiceAdjustment,
  type TeacherCategory,
  type TeacherCategoryRef,
} from '@unilim-edt/shared';
import type { SelectOption } from '@/types/models/utils';

/** Heures en français : 32 -> « 32 », 4.5 -> « 4,5 ». */
export const formatHours = (hours: number): string =>
  hours.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** « + 8 h », « − 32 h ». */
export const signedHours = (hours: number): string =>
  `${hours >= 0 ? '+' : '−'} ${formatHours(Math.abs(hours))} h`;

export const activeAdjustments = (adjustments: ServiceAdjustment[]): ServiceAdjustment[] =>
  adjustments.filter((adjustment) => adjustment.deletedAt === null);

export const deletedAdjustments = (adjustments: ServiceAdjustment[]): ServiceAdjustment[] =>
  adjustments.filter((adjustment) => adjustment.deletedAt !== null);

/** Total des ajustements qui comptent (non supprimés). */
export const adjustmentTotal = (adjustments: ServiceAdjustment[]): number =>
  Math.round(activeAdjustments(adjustments).reduce((sum, a) => sum + a.hours, 0) * 10) / 10;

/**
 * Ligne de calcul des heures dues : « 184 h (Enseignant-chercheur) − 24 h d'ajustements = 160 h ».
 * Sans heures dues du tout : « Pas d'heures dues (Vacataire). »
 */
export function dueSummary(
  category: Pick<TeacherCategoryRef, 'name' | 'dueHours'> | null,
  adjustments: ServiceAdjustment[],
): string {
  const label = category?.name ?? 'catégorie non définie';
  const due = dueHoursOf(category?.dueHours ?? null, adjustments);
  if (due === null) return `Pas d'heures dues (${label}).`;
  const base = category?.dueHours ?? 0;
  const total = adjustmentTotal(adjustments);
  const parts = [`${formatHours(base)} h (${label})`];
  if (total !== 0)
    parts.push(`${total > 0 ? '+' : '−'} ${formatHours(Math.abs(total))} h d'ajustements`);
  return `${parts.join(' ')} = ${formatHours(due)} h`;
}

/** « Malik Moussaoui · 24/11/2026 » ; l'auteur peut avoir été supprimé. */
export function adjustmentMeta(author: string | null, isoDate: string): string {
  const date = new Date(isoDate).toLocaleDateString('fr-FR');
  return `${author ?? 'Compte supprimé'} · ${date}`;
}

/** Saisie du formulaire d'ajustement : sens, nombre d'heures écrit à la main, commentaire. */
export function parseAdjustmentForm(
  sign: 1 | -1,
  hours: string,
  comment: string,
): { ok: true; value: CreateServiceAdjustment } | { ok: false; error: string } {
  const value = Number(hours.replace(',', '.'));
  if (hours.trim() === '' || !Number.isFinite(value) || value <= 0) {
    return { ok: false, error: 'Indiquez un nombre d’heures.' };
  }
  const parsed = createServiceAdjustmentSchema.safeParse({ hours: sign * value, comment });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Saisie invalide.' };
  }
  return { ok: true, value: parsed.data };
}

/** Choix de la catégorie dans les fenêtres d'enseignant : « Enseignant (396 h) ». */
export function categoryOptions(categories: TeacherCategory[]): SelectOption[] {
  return [
    { label: 'Non définie', value: null },
    ...categories.map((category) => ({
      label:
        category.dueHours === null
          ? `${category.name} (pas d'heures dues)`
          : `${category.name} (${formatHours(category.dueHours)} h)`,
      value: category.id,
    })),
  ];
}
