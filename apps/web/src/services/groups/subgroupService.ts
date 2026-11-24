import type {
  Group as ApiGroup,
  Promotion as ApiPromotion,
  Subgroup as ApiSubgroup,
} from '@unilim-edt/shared';
import { api, rejectWithMessage } from '@/api/client';
import type { Subgroup } from '@/types/models/groups';
import { toLegacySubgroup } from '@/services/groups/legacy';

type SubgroupPayload = {
  name?: string;
  students_count?: number;
  archived?: boolean;
};

const toApi = (payload: SubgroupPayload) => ({
  ...(payload.name !== undefined ? { name: payload.name } : {}),
  ...(payload.students_count !== undefined
    ? { studentsCount: Number(payload.students_count) }
    : {}),
  ...(payload.archived !== undefined ? { archived: payload.archived } : {}),
});

export const useSubgroupService = () => {
  /** Groupes de TP d'un groupe (ou de la promotion / de l'année si groupId n'est pas spécifié). */
  const getSubgroups = (
    groupId?: number,
    promotionId?: number,
    yearId: number = 1,
    forceRefresh = false,
    includeArchived = false,
  ): Promise<Subgroup[]> => {
    const config = {
      cache: forceRefresh ? false : undefined,
      params: includeArchived ? { includeArchived: 'true' } : undefined,
    };
    if (groupId !== undefined) {
      return api
        .get<ApiGroup>(`/groups/${groupId}`, config)
        .then((response) => response.data.subgroups.map(toLegacySubgroup))
        .catch(rejectWithMessage);
    }
    if (promotionId !== undefined) {
      return api
        .get<ApiPromotion>(`/promotions/${promotionId}`, config)
        .then((response) => response.data.groups.flatMap((g) => g.subgroups.map(toLegacySubgroup)))
        .catch(rejectWithMessage);
    }
    return api
      .get<ApiPromotion[]>(`/years/${yearId}/promotions`, config)
      .then((response) =>
        response.data.flatMap((p) => p.groups.flatMap((g) => g.subgroups.map(toLegacySubgroup))),
      )
      .catch(rejectWithMessage);
  };

  const getSubgroup = (subgroupId: number): Promise<Subgroup> =>
    api
      .get<ApiSubgroup>(`/subgroups/${subgroupId}`)
      .then((response) => toLegacySubgroup(response.data))
      .catch(rejectWithMessage);

  const addSubgroup = (groupId: number, payload: SubgroupPayload): Promise<Subgroup> =>
    api
      .post<ApiSubgroup>(`/groups/${groupId}/subgroups`, toApi(payload))
      .then((response) => toLegacySubgroup(response.data))
      .catch(rejectWithMessage);

  const updateSubgroup = (subgroupId: number, payload: SubgroupPayload): Promise<Subgroup> =>
    api
      .patch<ApiSubgroup>(`/subgroups/${subgroupId}`, toApi(payload))
      .then((response) => toLegacySubgroup(response.data))
      .catch(rejectWithMessage);

  const deleteSubgroup = (subgroupId: number): Promise<void> =>
    api
      .delete(`/subgroups/${subgroupId}`)
      .then(() => undefined)
      .catch(rejectWithMessage);

  return { getSubgroups, getSubgroup, addSubgroup, updateSubgroup, deleteSubgroup };
};
