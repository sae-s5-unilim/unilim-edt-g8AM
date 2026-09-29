import type { Group as ApiGroup, Subgroup as ApiSubgroup } from "@unilim-edt/shared";
import { api, rejectWithMessage } from "@/api/client";
import type { Subgroup } from "@/types/models/groups";
import { toLegacySubgroup } from "@/services/groups/legacy";

type SubgroupPayload = {
    name: string;
    students_count: number;
};

const toApi = (payload: SubgroupPayload) => ({
    name: payload.name,
    studentsCount: Number(payload.students_count),
});

export const useSubgroupService = () => {
    /** Groupes de TP d'un groupe de TD. */
    const getSubgroups = (groupId?: number): Promise<Subgroup[]> =>
        groupId === undefined
            ? Promise.resolve([])
            : api
            .get<ApiGroup>(`/groups/${groupId}`)
            .then((response) => response.data.subgroups.map(toLegacySubgroup))
            .catch(rejectWithMessage);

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
