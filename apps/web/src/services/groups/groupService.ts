import type { Group as ApiGroup, Promotion as ApiPromotion } from '@unilim-edt/shared';
import { api, rejectWithMessage } from '@/api/client';
import type { Group } from '@/types/models/groups';
import { toLegacyGroup } from '@/services/groups/legacy';

export const useGroupService = () => {
  /** Groupes de TD d'une promotion (ou tous les groupes de l'année si promotionId n'est pas spécifié). */
  const getGroups = (
    promotionId?: number,
    yearId: number = 1,
    forceRefresh = false,
  ): Promise<Group[]> => {
    const config = { cache: forceRefresh ? false : undefined };
    return promotionId !== undefined
      ? api
          .get<ApiPromotion>(`/promotions/${promotionId}`, config)
          .then((response) => response.data.groups.map(toLegacyGroup))
          .catch(rejectWithMessage)
      : api
          .get<ApiPromotion[]>(`/years/${yearId}/promotions`, config)
          .then((response) => response.data.flatMap((p) => p.groups.map(toLegacyGroup)))
          .catch(rejectWithMessage);
  };

  const getGroup = (groupId: number): Promise<Group> =>
    api
      .get<ApiGroup>(`/groups/${groupId}`)
      .then((response) => toLegacyGroup(response.data))
      .catch(rejectWithMessage);

  const addGroup = (promotionId: number, group: Group): Promise<Group> =>
    api
      .post<ApiGroup>(`/promotions/${promotionId}/groups`, { name: group.name })
      .then((response) => toLegacyGroup(response.data))
      .catch(rejectWithMessage);

  const updateGroup = (group: Group): Promise<Group> =>
    api
      .patch<ApiGroup>(`/groups/${group.id}`, { name: group.name })
      .then((response) => toLegacyGroup(response.data))
      .catch(rejectWithMessage);

  const deleteGroup = (groupId: number): Promise<void> =>
    api
      .delete(`/groups/${groupId}`)
      .then(() => undefined)
      .catch(rejectWithMessage);

  return { getGroups, getGroup, addGroup, updateGroup, deleteGroup };
};
