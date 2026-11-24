import type {
  Group as ApiGroup,
  Promotion as ApiPromotion,
  Subgroup as ApiSubgroup,
} from '@unilim-edt/shared';
import type { Group, Promotion, Subgroup } from '@/types/models/groups';

/** Traduction vers les types historiques du front (voir services/adapters.ts). */

export const toLegacySubgroup = (s: ApiSubgroup): Subgroup => ({
  id: s.id,
  name: s.name,
  students_count: s.studentsCount,
  archived: s.archived,
});

export const toLegacyGroup = (g: ApiGroup): Group => ({
  id: g.id,
  name: g.name,
  archived: g.archived,
  subgroups: g.subgroups.map(toLegacySubgroup),
});

/** Les périodes d'une promotion sont exposées comme ses « semestres », comme avant. */
export const toLegacyPromotion = (
  p: ApiPromotion,
  periodNumbers: Map<number, number>,
): Promotion => ({
  id: p.id,
  name: p.name,
  groups: p.groups.map(toLegacyGroup),
  semesters: p.periodIds.map((id) => ({ id, semester_number: periodNumbers.get(id) ?? 0 })),
});
