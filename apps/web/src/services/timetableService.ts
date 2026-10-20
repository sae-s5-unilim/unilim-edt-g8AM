import type { Promotion, WaitingCounts, Week } from '@unilim-edt/shared';
import { api } from '@/api/client';

/**
 * Données de navigation de l'écran EDT (listes de groupes et de semaines), au format que
 * l'écran attendait de l'ancienne API. Elles viennent des référentiels, déjà implémentés.
 */

export interface EdtYearGroups {
  id: number;
  label: string;
  groups: { id: number; name: string; type: 'group' | 'subgroup' }[];
}

/** Promotions d'une année, chacune avec ses groupes de TD puis leurs groupes de TP. */
export async function getEdtGroups(yearId: number): Promise<{ data: { years: EdtYearGroups[] } }> {
  const promotions = (await api.get<Promotion[]>(`/years/${yearId}/promotions`)).data;
  const years = promotions
    .map((p) => ({
      id: p.id,
      label: p.name,
      groups: p.groups.flatMap((g) => [
        { id: g.id, name: g.name, type: 'group' as const },
        ...g.subgroups.map((s) => ({ id: s.id, name: s.name, type: 'subgroup' as const })),
      ]),
    }))
    .filter((y) => y.groups.length > 0);
  return { data: { years } };
}

/** Semaines d'une année : `{ id, name, week_number }`. */
export async function getEdtWeeks(
  yearId: number,
): Promise<{ data: { id: number; name: string; week_number: number }[] }> {
  const weeks = (await api.get<Week[]>(`/years/${yearId}/weeks`)).data;
  return { data: weeks.map((w) => ({ id: w.id, name: w.name, week_number: w.number })) };
}

/**
 * Nombre de cours en attente d'une semaine, par promotion, groupe et sous-groupe. Jamais mis en
 * cache : il change à chaque génération, placement ou remise en attente.
 */
export async function getWaitingCounts(weekId: number): Promise<WaitingCounts> {
  return (
    await api.get<WaitingCounts>(`/weeks/${weekId}/waiting-counts`, {
      cache: false,
      forceRefresh: true,
    })
  ).data;
}
