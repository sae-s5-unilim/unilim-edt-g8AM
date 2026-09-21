import axios from "axios";
import { API_ENDPOINTS, MESSAGES } from "@/constants";
import { Subgroup } from "@/types/models/groups";

type SubgroupPayload = {
    name: string;
    students_count: number;
};

export const useSubgroupService = () => {
    const getSubgroups = (groupId?: number): Promise<Subgroup[]> => {
        const url = groupId
            ? `${API_ENDPOINTS.SUBGROUPS}/${groupId}`
            : API_ENDPOINTS.SUBGROUPS;
        return new Promise((resolve, reject) =>
            axios
                .get(url)
                .then((response) => resolve(response.data))
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const getSubgroup = (subgroupId: number): Promise<Subgroup> => {
        return new Promise((resolve, reject) =>
            axios
                .get(`${API_ENDPOINTS.SUBGROUP}/${subgroupId}`)
                .then((response) => resolve(response.data))
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const addSubgroup = (
        groupId: number,
        payload: SubgroupPayload
    ): Promise<Subgroup> => {
        return new Promise((resolve, reject) =>
            axios
                .post(`${API_ENDPOINTS.SUBGROUP}/${groupId}`, payload)
                .then((response) => resolve(response.data))
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const updateSubgroup = (
        subgroupId: number,
        payload: SubgroupPayload
    ): Promise<Subgroup> => {
        return new Promise((resolve, reject) =>
            axios
                .put(`${API_ENDPOINTS.SUBGROUP}/${subgroupId}`, payload)
                .then((response) =>
                    resolve(response.data?.subgroup ?? response.data)
                )
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const deleteSubgroup = (subgroupId: number): Promise<Subgroup> => {
        return new Promise((resolve, reject) =>
            axios
                .delete(`${API_ENDPOINTS.SUBGROUP}/${subgroupId}`)
                .then((response) => resolve(response.data))
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    return {
        getSubgroups,
        getSubgroup,
        addSubgroup,
        updateSubgroup,
        deleteSubgroup,
    };
};
