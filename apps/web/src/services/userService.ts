import type { User as ApiUser } from "@unilim-edt/shared";
import { api, rejectWithMessage } from "@/api/client";
import type { User } from "@/types/models/teachers";
import { toLegacyUser } from "@/services/adapters";

export const useUserService = () => {
    const getUsers = (): Promise<User[]> =>
        api
            .get<ApiUser[]>("/users")
            .then((response) => response.data.map(toLegacyUser))
            .catch(rejectWithMessage);

    return { getUsers };
};
