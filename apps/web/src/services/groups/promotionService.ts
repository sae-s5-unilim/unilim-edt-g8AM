import type { Promotion as ApiPromotion, Year } from "@unilim-edt/shared";
import { api, rejectWithMessage } from "@/api/client";
import type { Promotion } from "@/types/models/groups";
import { toLegacyPromotion } from "@/services/groups/legacy";

type PromotionPayload = {
    name: string;
    semester_ids?: number[];
};

/** Numéro de chaque période d'une année, pour afficher « Semestre 2 » à partir d'un identifiant. */
async function periodNumbers(yearId: number): Promise<Map<number, number>> {
    const year = (await api.get<Year>(`/years/${yearId}`)).data;
    return new Map(year.periods.map((p) => [p.id, p.number]));
}

export const usePromotionService = () => {
    /** Promotions d'une année, avec leurs groupes et sous-groupes. */
    const getPromotions = async (yearId: number): Promise<Promotion[]> => {
        try {
            const [promotions, numbers] = await Promise.all([
                api.get<ApiPromotion[]>(`/years/${yearId}/promotions`),
                periodNumbers(yearId),
            ]);
            return promotions.data.map((p) => toLegacyPromotion(p, numbers));
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    const getPromotion = async (promotionId: number): Promise<Promotion> => {
        try {
            const promotion = (await api.get<ApiPromotion>(`/promotions/${promotionId}`)).data;
            return toLegacyPromotion(promotion, await periodNumbers(promotion.yearId));
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    const addPromotion = async (yearId: number, promotion: PromotionPayload): Promise<Promotion> => {
        try {
            const created = await api.post<ApiPromotion>(`/years/${yearId}/promotions`, {
                name: promotion.name,
                periodIds: promotion.semester_ids ?? [],
            });
            return toLegacyPromotion(created.data, await periodNumbers(yearId));
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    const updatePromotion = async (promotion: PromotionPayload & { id: number }): Promise<Promotion> => {
        try {
            const updated = await api.patch<ApiPromotion>(`/promotions/${promotion.id}`, {
                name: promotion.name,
                periodIds: promotion.semester_ids,
            });
            return toLegacyPromotion(updated.data, await periodNumbers(updated.data.yearId));
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    const deletePromotion = (promotionId: number): Promise<void> =>
        api
            .delete(`/promotions/${promotionId}`)
            .then(() => undefined)
            .catch(rejectWithMessage);

    return { getPromotions, getPromotion, addPromotion, updatePromotion, deletePromotion };
};
