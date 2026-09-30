import type { Year } from "@unilim-edt/shared";
import { api, rejectWithMessage } from "@/api/client";
import type { Period } from "@/types/models/periods";
import { toPeriods } from "@/services/adapters";

export const usePeriodService = () => {
    /** Périodes (semestres ou trimestres) d'une année : `GET /api/years/:id`. */
    const getPeriods = (yearId: number): Promise<Period[]> =>
        api
            .get<Year>(`/years/${yearId}`)
            .then((response) => toPeriods(response.data))
            .catch(rejectWithMessage);

    return { getPeriods };
};
