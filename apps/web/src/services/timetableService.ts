import type {
  AbsentTeacherEntry,
  Generation,
  GenerationCheck,
  Promotion,
  Slot,
  TimetableEntry,
  WaitingCounts,
  Week,
  WeekEntryCount,
} from '@unilim-edt/shared';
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

/** Semaines d'une année : `{ id, name, week_number, startDate, endDate }`. */
export async function getEdtWeeks(yearId: number): Promise<{
  data: {
    id: number;
    name: string;
    week_number: number;
    startDate?: string | null;
    endDate?: string | null;
    isCompleted: boolean;
  }[];
}> {
  const weeks = (await api.get<Week[]>(`/years/${yearId}/weeks`)).data;
  return {
    data: weeks.map((w) => ({
      id: w.id,
      name: w.name,
      week_number: w.number,
      startDate: w.startDate,
      endDate: w.endDate,
      isCompleted: w.isCompleted,
    })),
  };
}

/**
 * Cours posés et en attente d'une promotion, semaine par semaine : repères du sélecteur de
 * semaine. Jamais mis en cache, pour la même raison que les cours en attente.
 */
export async function getWeekEntryCounts(
  yearId: number,
  promotionId: number,
): Promise<WeekEntryCount[]> {
  return (
    await api.get<WeekEntryCount[]>(`/years/${yearId}/week-entry-counts`, {
      params: { promotionId },
      cache: false,
      forceRefresh: true,
    })
  ).data;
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

/** Cours posés alors qu'un de leurs enseignants est indisponible (administrateur seulement). */
export async function getAbsentTeachers(weekId: number): Promise<AbsentTeacherEntry[]> {
  return (
    await api.get<AbsentTeacherEntry[]>(`/weeks/${weekId}/absent-teachers`, {
      cache: false,
      forceRefresh: true,
    })
  ).data;
}

/**
 * La semaine a-t-elle au moins un cours posé dans la grille, pour l'une de ces promotions ?
 * Une génération traite toute la semaine d'un coup : un seul cours placé suffit, on s'arrête au
 * premier trouvé.
 */
export async function hasPlacedCourses(weekId: number, promotionIds: number[]): Promise<boolean> {
  for (const promotionId of promotionIds) {
    const { data } = await api.get<TimetableEntry[]>('/timetable-entries', {
      params: { weekId, promotionId },
      cache: false,
      forceRefresh: true,
    });
    if (data.some((entry) => entry.weekday !== null && entry.startTime !== null)) return true;
  }
  return false;
}

/**
 * Reporte un cours en attente à une autre semaine : une copie en attente y est créée, le cours
 * d'origine reste en place comme référence gelée. Renvoie la copie.
 */
export async function postponeEntry(entryId: number, weekId: number): Promise<TimetableEntry> {
  return (await api.post<TimetableEntry>(`/timetable-entries/${entryId}/postpone`, { weekId }))
    .data;
}

/** Retire un cours (une copie reportée, par exemple : la référence redevient modifiable). */
export async function deleteEntry(entryId: number): Promise<void> {
  await api.delete(`/timetable-entries/${entryId}`);
}

/**
 * Ce que l'on constate avant de générer la semaine, sur les semaines précédentes (cours sans cours
 * placé ni reporté, groupes qui n'ont pas le même volume). Jamais mis en cache : il change à
 * chaque placement.
 */
export async function getGenerationCheck(
  weekId: number,
  promotionIds: number[],
): Promise<GenerationCheck> {
  return (
    await api.get<GenerationCheck>(`/weeks/${weekId}/generation-check`, {
      params: promotionIds.length > 0 ? { promotionIds: promotionIds.join(',') } : {},
      cache: false,
      forceRefresh: true,
    })
  ).data;
}

/**
 * Générations d'une semaine, la plus récente en premier. Jamais mis en cache : la page les relit
 * toutes les 2 s tant qu'une génération tourne, et doit voir son statut changer.
 */
export async function getWeekGenerations(weekId: number): Promise<Generation[]> {
  return (
    await api.get<Generation[]>('/generations', {
      params: { weekId },
      cache: false,
      forceRefresh: true,
    })
  ).data;
}

/**
 * Ce qu'il faut pour comparer le prévisionnel et l'EDT d'une semaine : les créneaux de la semaine
 * (toutes promotions) et les cours de la promotion. Jamais mis en cache : les deux changent à chaque
 * génération ou placement.
 */
export async function getWeekComparisonSources(
  weekId: number,
  promotionId: number,
): Promise<{ slots: Slot[]; entries: TimetableEntry[] }> {
  const [slots, entries] = await Promise.all([
    api.get<Slot[]>(`/weeks/${weekId}/slots`, { cache: false, forceRefresh: true }),
    api.get<TimetableEntry[]>('/timetable-entries', {
      params: { weekId, promotionId },
      cache: false,
      forceRefresh: true,
    }),
  ]);
  return { slots: slots.data, entries: entries.data };
}

/**
 * Marque une semaine comme réalisée, ou la rouvre (ADMIN). Réalisée, son emploi du temps ne se
 * modifie plus et seul l'export des heures dues la compte.
 */
export async function setWeekCompleted(weekId: number, isCompleted: boolean): Promise<Week> {
  return (await api.patch<Week>(`/weeks/${weekId}`, { isCompleted })).data;
}

/** Annule un lancement : le solveur s'arrête et l'emploi du temps redevient celui d'avant. */
export async function cancelGenerationBatch(batchId: string): Promise<void> {
  await api.post(`/generations/batches/${batchId}/cancel`);
}
